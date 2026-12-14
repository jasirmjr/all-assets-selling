// Ad links (/?offer=CODE): visitors from the link pay each pack's offer price without typing a code.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { ensureAdOfferTable, normalizeAdCode } from '../../services/adOffer.service.js';

const router = Router();
router.use((_req, _res, next) => ensureAdOfferTable().then(() => next(), next));

const schema = z.object({
  name: z.string().trim().min(1, 'is required').max(80),
  code: z
    .string()
    .trim()
    .min(2, 'needs at least 2 characters')
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'can only use letters, numbers, - and _')
    .transform(normalizeAdCode),
  active: z.boolean().default(true),
});

/** A code is shared by the link and old orders, so it must not clash with another ad link. */
async function assertCodeFree(code, exceptId) {
  const other = await prisma.adOffer.findUnique({ where: { code } });
  if (other && other.id !== exceptId) throw new HttpError(400, 'Another ad link already uses this code');
}

router.get('/', async (_req, res) => {
  const rows = await prisma.adOffer.findMany({ orderBy: { createdAt: 'desc' } });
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
  });
});

router.post('/', async (req, res) => {
  const data = parse(schema, req.body);
  await assertCodeFree(data.code);
  const a = await prisma.adOffer.create({ data });
  await logActivity({ actorId: req.user.id, entity: 'AD_OFFER', entityId: a.id, action: 'CREATED', message: `Ad link "${a.name}" (${a.code}) created` });
  res.status(201).json({ adOffer: a });
});

router.put('/:id', async (req, res) => {
  const data = parse(schema, req.body);
  const found = await prisma.adOffer.findUnique({ where: { id: req.params.id } });
  if (!found) throw notFound('Ad link not found');
  await assertCodeFree(data.code, found.id);
  const a = await prisma.adOffer.update({ where: { id: found.id }, data });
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
