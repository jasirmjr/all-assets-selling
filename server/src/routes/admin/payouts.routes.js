import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { balances, dateRange } from '../../services/stats.service.js';

const router = Router();
const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;

router.get('/', async (req, res) => {
  const where = { paidAt: dateRange(req.query) };
  if (req.query.influencerId) where.influencerId = String(req.query.influencerId);
  const [payouts, bal, influencers] = await Promise.all([
    prisma.payout.findMany({
      where,
      include: { influencer: { select: { code: true, user: { select: { name: true } } } } },
      orderBy: { paidAt: 'desc' },
    }),
    balances(),
    prisma.influencer.findMany({
      select: { id: true, code: true, upiId: true, payoutMethod: true, bankDetails: true, user: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    }),
  ]);
  res.json({
    payouts,
    // Who is owed what right now
    summary: influencers.map((i) => ({
      influencerId: i.id,
      name: i.user.name,
      code: i.code,
      payoutMethod: i.payoutMethod,
      upiId: i.upiId,
      bankDetails: i.bankDetails,
      ...(bal.get(i.id) || { earned: 0, paid: 0, pending: 0 }),
    })),
  });
});

router.post('/', async (req, res) => {
  const data = parse(
    z.object({
      influencerId: z.string(),
      amount: z.number().int().positive(), // paise
      method: z.enum(['UPI', 'BANK', 'CASH', 'OTHER']),
      reference: z.string().trim().max(200).optional().nullable(),
      note: z.string().trim().max(1000).optional().nullable(),
      paidAt: z.coerce.date().optional(),
    }),
    req.body,
  );
  const inf = await prisma.influencer.findUnique({ where: { id: data.influencerId }, include: { user: true } });
  if (!inf) throw notFound('Influencer not found');
  const payout = await prisma.payout.create({ data });
  await logActivity({
    actorId: req.user.id,
    entity: 'PAYOUT',
    entityId: payout.id,
    action: 'PAID',
    message: `Paid ${rupees(payout.amount)} to ${inf.user.name} via ${payout.method}${
      payout.reference ? ` (ref ${payout.reference})` : ''
    }`,
  });
  res.status(201).json({ payout });
});

/** Payouts are never deleted: voiding keeps the record and reverses it in the balance. */
router.post('/:id/void', async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(3, 'please give a reason').max(500) }), req.body);
  const payout = await prisma.payout.findUnique({
    where: { id: req.params.id },
    include: { influencer: { include: { user: true } } },
  });
  if (!payout) throw notFound('Payout not found');
  if (payout.status === 'VOID') throw new HttpError(400, 'This payout is already void');
  const updated = await prisma.payout.update({
    where: { id: payout.id },
    data: { status: 'VOID', voidedAt: new Date(), voidReason: reason },
  });
  await logActivity({
    actorId: req.user.id,
    entity: 'PAYOUT',
    entityId: payout.id,
    action: 'VOIDED',
    message: `Voided payout of ${rupees(payout.amount)} to ${payout.influencer.user.name}: ${reason}`,
  });
  res.json({ payout: updated });
});

export default router;
