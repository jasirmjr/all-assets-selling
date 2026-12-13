// Number cards shown above the store footer.
import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';

// Starting cards, added once when the table is first created. The admin edits them afterwards.
const DEFAULTS = [
  { value: 100, suffix: '+', label: 'Happy customers' },
  { value: 10, suffix: '+', label: 'Creator packs' },
  { value: 100, suffix: '%', label: 'Instant delivery' },
];

// The live database can't be reached by `prisma db push` from every machine, so the table is
// created here on first use. Matches what `prisma db push` makes for the StatCounter model.
let ready;
export function ensureStatCounterTable() {
  ready ??= (async () => {
    const [{ exists }] = await prisma.$queryRawUnsafe(`SELECT to_regclass('"StatCounter"') IS NOT NULL AS "exists"`);
    if (exists) return;
    // One transaction holding a lock, so two servers starting at once can't add the defaults twice
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(784512)`);
      await tx.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "StatCounter" (
          "id" TEXT NOT NULL,
          "value" INTEGER NOT NULL,
          "prefix" TEXT,
          "suffix" TEXT,
          "label" TEXT NOT NULL,
          "sortOrder" INTEGER NOT NULL DEFAULT 0,
          "active" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL,
          CONSTRAINT "StatCounter_pkey" PRIMARY KEY ("id")
        )`);
      // Only seed a brand-new table, so cards the admin deleted never come back
      if (!(await tx.statCounter.count())) {
        await tx.statCounter.createMany({
          data: DEFAULTS.map((d, i) => ({ id: randomUUID(), ...d, sortOrder: i })),
        });
      }
    });
  })().catch((e) => {
    ready = undefined; // try again on the next request
    throw e;
  });
  return ready;
}

export async function publicStatCounters() {
  await ensureStatCounterTable();
  return prisma.statCounter.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, value: true, prefix: true, suffix: true, label: true },
  });
}
