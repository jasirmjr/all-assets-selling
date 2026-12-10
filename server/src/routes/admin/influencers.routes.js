import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { balances, dateRange, trackingReport } from '../../services/stats.service.js';
import { influencerDaily, influencerStatement } from '../../services/ledger.service.js';

const router = Router();

const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,20}$/, '3-20 letters/numbers');

const percent = z.number().min(0).max(100);
const opt = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .nullable()
  .transform((v) => v || null);

const profileSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED']),
  commissionRate: percent,
  // One code for everything: buyers type it as a coupon, and links use it as /?ref=CODE
  couponCode: code,
  phone: opt,
  instagram: opt,
  youtube: opt,
  payoutMethod: z.enum(['UPI', 'BANK']).optional().nullable(),
  upiId: opt,
  bankDetails: opt,
  notes: opt,
});

const userFields = ['name', 'email'];
const splitUser = (data) => {
  const user = {};
  const influencer = {};
  for (const [k, v] of Object.entries(data)) {
    if (userFields.includes(k)) user[k] = k === 'email' ? v.toLowerCase() : v;
    else influencer[k] = v;
  }
  if (influencer.couponCode) influencer.code = influencer.couponCode;
  return { user, influencer };
};

/** Coupon codes double as link codes, so a new code must not clash with anyone else's. */
async function assertCodeFree(codeValue, exceptId) {
  const clash = await prisma.influencer.findFirst({
    where: { id: exceptId ? { not: exceptId } : undefined, OR: [{ code: codeValue }, { couponCode: codeValue }] },
    include: { user: { select: { name: true } } },
  });
  if (clash) throw new HttpError(409, `The code ${codeValue} is already used by ${clash.user.name}`);
}

router.get('/', async (_req, res) => {
  const [influencers, bal, promoCounts] = await Promise.all([
    prisma.influencer.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    balances(),
    prisma.promotion.groupBy({ by: ['influencerId'], _count: true }),
  ]);
  const promos = new Map(promoCounts.map((p) => [p.influencerId, p._count]));
  res.json({
    influencers: influencers.map((i) => ({
      ...i,
      promotionsCount: promos.get(i.id) || 0,
      balance: bal.get(i.id) || { earned: 0, paid: 0, pending: 0 },
    })),
  });
});

router.get('/:id', async (req, res) => {
  const influencer = await prisma.influencer.findUnique({
    where: { id: req.params.id },
    include: {
      user: { select: { name: true, email: true } },
      promotions: { include: { product: { select: { id: true, title: true, slug: true, status: true } } } },
      payouts: { orderBy: { paidAt: 'desc' } },
    },
  });
  if (!influencer) throw notFound('Influencer not found');
  const [orders, report] = await Promise.all([
    prisma.order.findMany({
      where: { influencerId: influencer.id },
      include: { product: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    trackingReport({ influencerId: influencer.id }),
  ]);
  res.json({ influencer, orders, stats: report.influencers[0], products: report.products });
});

router.get('/:id/statement', async (req, res) => {
  const inf = await prisma.influencer.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!inf) throw notFound('Influencer not found');
  res.json(await influencerStatement(inf.id, dateRange(req.query)));
});

router.get('/:id/performance', async (req, res) => {
  res.json({ days: await influencerDaily(req.params.id, dateRange(req.query)) });
});

const DEFAULT_INFLUENCER_PASSWORD = process.env.DEFAULT_INFLUENCER_PASSWORD || 'prekit@4368';

router.post('/', async (req, res) => {
  const data = parse(
    profileSchema.extend({
      password: z
        .string()
        .optional()
        .transform((v) => (v?.trim() ? v : DEFAULT_INFLUENCER_PASSWORD))
        .pipe(z.string().min(8, 'must be at least 8 characters')),
    }),
    req.body,
  );
  const { password, ...rest } = data;
  const { user, influencer } = splitUser(rest);
  await assertCodeFree(influencer.couponCode);
  const created = await prisma.user.create({
    data: {
      ...user,
      role: 'INFLUENCER',
      passwordHash: await bcrypt.hash(password, 10),
      influencer: { create: influencer },
    },
    include: { influencer: true },
  });
  await logActivity({
    actorId: req.user.id,
    entity: 'INFLUENCER',
    entityId: created.influencer.id,
    action: 'CREATED',
    message: `Added influencer ${created.name} (coupon ${influencer.couponCode}, ${influencer.commissionRate}% commission)`,
  });
  res.status(201).json({ influencer: created.influencer });
});

router.patch('/:id', async (req, res) => {
  const data = parse(profileSchema.partial().extend({ password: z.string().min(8).optional() }), req.body);
  const before = await prisma.influencer.findUnique({ where: { id: req.params.id }, include: { user: true } });
  if (!before) throw notFound('Influencer not found');

  const { password, ...rest } = data;
  const { user, influencer } = splitUser(rest);
  if (influencer.couponCode && influencer.couponCode !== before.couponCode) await assertCodeFree(influencer.couponCode, before.id);
  if (password) user.passwordHash = await bcrypt.hash(password, 10);

  const updated = await prisma.influencer.update({
    where: { id: before.id },
    data: { ...influencer, user: Object.keys(user).length ? { update: user } : undefined },
  });

  // Human readable change log for the things that affect money
  const changes = [];
  const watch = {
    commissionRate: (v) => `${v}%`,
    couponCode: (v) => v || 'none',
    status: (v) => v,
  };
  for (const [k, fmt] of Object.entries(watch)) {
    if (influencer[k] !== undefined && influencer[k] !== before[k]) {
      changes.push(`${k} ${fmt(before[k])} → ${fmt(updated[k])}`);
    }
  }
  if (password) changes.push('password reset');
  if (changes.length) {
    await logActivity({
      actorId: req.user.id,
      entity: 'INFLUENCER',
      entityId: updated.id,
      action: 'UPDATED',
      message: `${user.name || before.user.name}: ${changes.join(', ')}`,
    });
  }
  res.json({ influencer: updated });
});

router.delete('/:id', async (req, res) => {
  const inf = await prisma.influencer.findUnique({ where: { id: req.params.id }, include: { user: true } });
  if (!inf) throw notFound('Influencer not found');
  // Deleting would erase their payout history and unlink their sales, so only allow it for unused accounts
  const [sales, payouts] = await Promise.all([
    prisma.order.count({ where: { influencerId: inf.id, status: { in: ['PAID', 'REFUNDED'] } } }),
    prisma.payout.count({ where: { influencerId: inf.id } }),
  ]);
  if (sales || payouts) {
    throw new HttpError(400, `${inf.user.name} has ${sales} sale(s) and ${payouts} payout(s) on record. Suspend them instead so the history is kept.`);
  }
  await prisma.user.delete({ where: { id: inf.userId } });
  await logActivity({
    actorId: req.user.id,
    entity: 'INFLUENCER',
    entityId: inf.id,
    action: 'DELETED',
    message: `Deleted influencer ${inf.user.name} (${inf.code})`,
  });
  res.json({ ok: true });
});

/* ---------- Products this influencer promotes ---------- */

router.put('/:id/promotions/:productId', async (req, res) => {
  const { commissionRate, active } = parse(
    z.object({ commissionRate: percent.nullable().optional(), active: z.boolean().optional() }),
    req.body,
  );
  const [inf, product] = await Promise.all([
    prisma.influencer.findUnique({ where: { id: req.params.id }, include: { user: true } }),
    prisma.product.findUnique({ where: { id: req.params.productId } }),
  ]);
  if (!inf || !product) throw notFound();
  const key = { influencerId: inf.id, productId: product.id };
  const promotion = await prisma.promotion.upsert({
    where: { influencerId_productId: key },
    create: { ...key, commissionRate: commissionRate ?? null, active: active ?? true },
    update: { commissionRate, active },
  });
  await logActivity({
    actorId: req.user.id,
    entity: 'PROMOTION',
    entityId: promotion.id,
    action: 'UPDATED',
    message: `${inf.user.name} → "${product.title}": commission ${
      promotion.commissionRate == null ? `default (${inf.commissionRate}%)` : `${promotion.commissionRate}%`
    }${promotion.active ? '' : ', paused'}`,
  });
  res.json({ promotion });
});

router.delete('/:id/promotions/:productId', async (req, res) => {
  await prisma.promotion.delete({
    where: { influencerId_productId: { influencerId: req.params.id, productId: req.params.productId } },
  });
  res.json({ ok: true });
});

export default router;
