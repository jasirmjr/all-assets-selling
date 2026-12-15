// Ad links: visitors from /?offer=CODE or /p/slug?offer=CODE pay each pack's offer price without typing a coupon.
import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';

export const normalizeAdCode = (code) => String(code || '').trim().toUpperCase();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates a unique uppercase ad link code (e.g. PREMIERE-4K9A or AD-7M2Q) so admins never have to invent one. */
export async function generateAdCode(seed = '') {
  const prefix = String(seed)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 8) || 'AD';
  for (let i = 0; i < 10; i++) {
    const bytes = crypto.randomBytes(4);
    const suffix = Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
    const code = `${prefix}-${suffix}`;
    if (!(await prisma.adOffer.findUnique({ where: { code }, select: { id: true } }))) return code;
  }
  return `AD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

// The live database can't be reached by `prisma db push` from every machine, so the table is
// created here on first use. Matches what `prisma db push` makes for the AdOffer model.
let ready;
export function ensureAdOfferTable() {
  ready ??= (async () => {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "AdOffer" (
        "id" TEXT NOT NULL,
        "code" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "productId" TEXT,
        "active" BOOLEAN NOT NULL DEFAULT true,
        "clicks" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "AdOffer_pkey" PRIMARY KEY ("id")
      )`);
    await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "AdOffer_code_key" ON "AdOffer"("code")`);
    // Added after the first release, so existing tables get them too
    await prisma.$executeRawUnsafe(`ALTER TABLE "AdOffer" ADD COLUMN IF NOT EXISTS "clicks" INTEGER NOT NULL DEFAULT 0`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "AdOffer" ADD COLUMN IF NOT EXISTS "productId" TEXT`);
    await prisma.$executeRawUnsafe(`
      DO $$ BEGIN
        ALTER TABLE "AdOffer" ADD CONSTRAINT "AdOffer_productId_fkey"
          FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;`);
  })().catch((e) => {
    ready = undefined; // try again on the next request
    throw e;
  });
  return ready;
}

/** The ad link for this code if it is switched on, else null. */
export async function findActiveAdOffer(rawCode) {
  const code = normalizeAdCode(rawCode);
  if (!code) return null;
  await ensureAdOfferTable();
  return prisma.adOffer.findFirst({ where: { code, active: true } });
}

/** What a buyer from an ad link pays for this pack: the pack's offer price, if it has one. */
export function adPriceFor(product) {
  return product.couponPrice != null && product.couponPrice < product.price ? product.couponPrice : null;
}

/** Counts one opening of the ad link. Returns the link if it is switched on, else null. */
export async function recordAdClick(rawCode) {
  const ad = await findActiveAdOffer(rawCode);
  if (!ad) return null;
  await prisma.adOffer.update({ where: { id: ad.id }, data: { clicks: { increment: 1 } } });
  return ad;
}
