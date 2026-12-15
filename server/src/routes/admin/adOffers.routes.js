// Ad links (/?offer=CODE or /p/slug?offer=CODE): visitors from the link pay each pack's offer price without typing a code.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { ensureAdOfferTable, generateAdCode, normalizeAdCode } from '../../services/adOffer.service.js';

const router = Router();
router.use((_req, _res, next) => ensureAdOfferTable().then(() => next(), next));

const productSelect = { id: true, title: true, slug: true, price: true, couponPrice: true, status: true };

const schema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  code: z
    .string()
    .trim()
    .max(30)
    .optional()
    .default('')
    .transform(normalizeAdCode)
    .refine((v) => !v || (v.length >= 2 && /^[A-Za-z0-9_-]+$/.test(v)), {
      message: 'needs at least 2 characters (letters, numbers, - and _)',
    }),
  productId: z.string().trim().optional().nullable().transform((v) => v || null),
  active: z.boolean().default(true),
});

/** A code is shared by the link and old orders, so it must not clash with another ad link. */
async function assertCodeFree(code, exceptId) {
  const other = await prisma.adOffer.findUnique({ where: { code } });
  if (other && other.id !== exceptId) throw new HttpError(400, 'Another ad link already uses this code');
}

async function resolveTargetProduct(productId) {
  if (!productId) return null;
  const product = await prisma.product.findUnique({ where: { id: productId }, select: productSelect });
  if (!product) throw new HttpError(400, 'Selected pack was not found');
  return product;
}

router.get('/', async (_req, res) => {
  const [rows, products] = await Promise.all([
    prisma.adOffer.findMany({ orderBy: { createdAt: 'desc' }, include: { product: { select: productSelect } } }),
    prisma.product.findMany({
      where: { status: 'ACTIVE' },
      select: productSelect,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    }),
  ]);
  // Paid sales and revenue per link
  const sales = await prisma.order.groupBy({
    by: ['couponCode'],
    where: { source: 'AD', status: 'PAID', couponCode: { in: rows.map((r) => r.code) } },
    _count: true,
    _sum: { amount: true },
  });
  const byCode = new Map(sales.map((s) => [s.couponCode, s]));
  res.json({
    adOffers: rows.map((r) => ({ ...r, sales: byCode.get(r.code)?._count || 0, revenue: byCode.get(r.code)?._sum.amount || 0 })),
    products,
  });
});

router.post('/', async (req, res) => {
  const raw = parse(schema, req.body);
  const product = await resolveTargetProduct(raw.productId);
  const name = raw.name || (product ? product.title.slice(0, 80) : 'Meta ads');
  const code = raw.code || (await generateAdCode(product?.slug || name));
  await assertCodeFree(code);
  const a = await prisma.adOffer.create({
    data: { name, code, productId: product?.id ?? null, active: raw.active },
    include: { product: { select: productSelect } },
  });
  await logActivity({ actorId: req.user.id, entity: 'AD_OFFER', entityId: a.id, action: 'CREATED', message: `Ad link "${a.name}" (${a.code}) created` });
  res.status(201).json({ adOffer: a });
});

router.put('/:id', async (req, res) => {
  const raw = parse(schema, req.body);
  const found = await prisma.adOffer.findUnique({ where: { id: req.params.id } });
  if (!found) throw notFound('Ad link not found');
  const product = await resolveTargetProduct(raw.productId);
  const name = raw.name || (product ? product.title.slice(0, 80) : found.name);
  const code = raw.code || found.code;
  await assertCodeFree(code, found.id);
  const a = await prisma.adOffer.update({
    where: { id: found.id },
    data: { name, code, productId: product?.id ?? null, active: raw.active },
    include: { product: { select: productSelect } },
  });
  const what = found.active !== a.active ? (a.active ? 'switched on' : 'switched off') : 'updated';
  await logActivity({ actorId: req.user.id, entity: 'AD_OFFER', entityId: a.id, action: 'UPDATED', message: `Ad link "${a.name}" (${a.code}) ${what}` });
  res.json({ adOffer: a });
});

router.delete('/:id', async (req, res) => {
  const found = await prisma.adOffer.findUnique({ where: { id: req.params.id } });
  if (!found) throw notFound('Ad link not found');
  await prisma.adOffer.delete({ where: { id: found.id } });
  await logActivity({ actorId: req.user.id, entity: 'AD_OFFER', entityId: found.id, action: 'DELETED', message: `Ad link "${found.name}" (${found.code}) deleted` });
  res.json({ ok: true });
});

export default router;
