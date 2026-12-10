import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { balances, dateRange, trackingReport } from '../../services/stats.service.js';
import { influencerDaily, influencerStatement } from '../../services/ledger.service.js';
import { listPromotions } from '../../services/promotion.service.js';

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
  // Referral code used in their links (/?ref=CODE). Coupon codes are set per pack on each promotion.
  code,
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
  return { user, influencer };
};

/**
 * Every code (referral or coupon) belongs to exactly one influencer, so a code always tells us who earns.
 * The same influencer may reuse their own code on several packs and as their referral code.
 */
async function assertCodeFree(codeValue, influencerId) {
  const notMine = influencerId ? { not: influencerId } : undefined;
  const [inf, promo] = await Promise.all([
    prisma.influencer.findFirst({
      where: { id: notMine, OR: [{ code: codeValue }, { couponCode: codeValue }] },
      include: { user: { select: { name: true } } },
    }),
    prisma.promotion.findFirst({
      where: { influencerId: notMine, couponCode: codeValue },
      include: { influencer: { include: { user: { select: { name: true } } } } },
    }),
  ]);
  const owner = inf?.user.name || promo?.influencer.user.name;
  if (owner) throw new HttpError(409, `The code ${codeValue} is already used by ${owner}`);
}

router.get('/', async (_req, res) => {
  const [influencers, bal, promos] = await Promise.all([
    prisma.influencer.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    balances(),
    prisma.promotion.findMany({ select: { influencerId: true, couponCode: true, active: true } }),
  ]);
  const byInf = new Map();
  for (const p of promos) {
    const r = byInf.get(p.influencerId) || { count: 0, active: 0, codes: new Set() };
    r.count++;
    if (p.active) r.active++;
    if (p.couponCode) r.codes.add(p.couponCode);
    byInf.set(p.influencerId, r);
  }
  res.json({
    influencers: influencers.map((i) => {
      const r = byInf.get(i.id);
      return {
        ...i,
        promotionsCount: r?.count || 0,
        activePromotions: r?.active || 0,
        couponCodes: [...(r?.codes || [])].sort(),
        balance: bal.get(i.id) || { earned: 0, paid: 0, pending: 0 },
      };
    }),
  });
});

router.get('/:id', async (req, res) => {
  const influencer = await prisma.influencer.findUnique({
    where: { id: req.params.id },
    include: {
      user: { select: { name: true, email: true } },
      payouts: { orderBy: { paidAt: 'desc' } },
    },
  });
  if (!influencer) throw notFound('Influencer not found');
  const [orders, report, promotions] = await Promise.all([
    prisma.order.findMany({
      where: { influencerId: influencer.id },
      include: { product: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    trackingReport({ influencerId: influencer.id }),
    listPromotions({ influencerId: influencer.id }),
  ]);
  res.json({ influencer: { ...influencer, promotions }, orders, stats: report.influencers[0], products: report.products });
});

router.get('/:id/statement', async (req, res) => {
  const inf = await prisma.influencer.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!inf) throw notFound('Influencer not found');
  res.json(await influencerStatement(inf.id, dateRange(req.query)));
});

router.get('/:id/performance', async (req, res) => {
  res.json({ days: await influencerDaily(req.params.id, dateRange(req.query)) });
});


router.post('/', async (req, res) => {
  const data = parse(
    profileSchema.extend({
      password: z.string().min(8, 'must be at least 8 characters'),
    }),
    req.body,
  );
  const { password, ...rest } = data;
  const { user, influencer } = splitUser(rest);
  await assertCodeFree(influencer.code);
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
    message: `Added influencer ${created.name} (code ${influencer.code}, ${influencer.commissionRate}% commission)`,
  });
  res.status(201).json({ influencer: created.influencer });
});

router.patch('/:id', async (req, res) => {
  const data = parse(profileSchema.partial().extend({ password: z.string().min(8).optional() }), req.body);
  const before = await prisma.influencer.findUnique({ where: { id: req.params.id }, include: { user: true } });
  if (!before) throw notFound('Influencer not found');

  const { password, ...rest } = data;
  const { user, influencer } = splitUser(rest);
  if (influencer.code && influencer.code !== before.code) await assertCodeFree(influencer.code, before.id);
  if (password) user.passwordHash = await bcrypt.hash(password, 10);

  const updated = await prisma.influencer.update({
    where: { id: before.id },
    data: { ...influencer, user: Object.keys(user).length ? { update: user } : undefined },
  });

  // Human readable change log for the things that affect money
  const changes = [];
  const watch = {
    commissionRate: (v) => `${v}%`,
    code: (v) => v || 'none',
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

const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;
// null or '' clears the date (checked BEFORE coercion: new Date(null) would be 1 Jan 1970)
const dateOrNull = z.preprocess((v) => (v === '' ? null : v), z.union([z.null(), z.coerce.date()])).optional();

/**
 * Create or update the settings of one influencer x pack assignment.
 * Fields left out keep their current value; null clears an optional setting.
 */
router.put('/:id/promotions/:productId', async (req, res) => {
  const data = parse(
    z.object({
      commissionRate: percent.nullable().optional(),
      active: z.boolean().optional(),
      couponCode: z.union([code, z.literal(''), z.null()]).optional().transform((v) => (v === '' ? null : v)),
      couponPrice: z.number().int().min(100, 'minimum coupon price is ₹1').nullable().optional(),
      startsAt: dateOrNull,
      endsAt: dateOrNull,
      maxUses: z.number().int().positive('usage limit must be at least 1').nullable().optional(),
    }),
    req.body,
  );
  const [inf, product] = await Promise.all([
    prisma.influencer.findUnique({ where: { id: req.params.id }, include: { user: true } }),
    prisma.product.findUnique({ where: { id: req.params.productId } }),
  ]);
  if (!inf || !product) throw notFound();
  const key = { influencerId: inf.id, productId: product.id };
  const before = await prisma.promotion.findUnique({ where: { influencerId_productId: key } });
  const next = { ...before, ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) };

  if (next.couponCode && next.couponCode !== before?.couponCode) await assertCodeFree(next.couponCode, inf.id);
  if (next.couponPrice != null && next.couponPrice >= product.price) {
    throw new HttpError(400, `The coupon price for "${product.title}" must be lower than its price (${rupees(product.price)})`);
  }
  if (next.startsAt && next.endsAt && next.endsAt <= next.startsAt) throw new HttpError(400, 'The end date must be after the start date');

  const fields = ['commissionRate', 'active', 'couponCode', 'couponPrice', 'startsAt', 'endsAt', 'maxUses'];
  const values = Object.fromEntries(fields.filter((f) => data[f] !== undefined).map((f) => [f, data[f]]));
  const promotion = await prisma.promotion.upsert({
    where: { influencerId_productId: key },
    create: { ...key, active: true, ...values },
    update: values,
  });

  const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);
  const summary = [
    `commission ${promotion.commissionRate == null ? `default (${inf.commissionRate}%)` : `${promotion.commissionRate}%`}`,
    promotion.couponCode
      ? `coupon ${promotion.couponCode} at ${promotion.couponPrice != null ? rupees(promotion.couponPrice) : 'the pack offer price'}`
      : 'no coupon',
    promotion.startsAt || promotion.endsAt ? `valid ${day(promotion.startsAt) || 'now'} → ${day(promotion.endsAt) || 'no end'}` : null,
    promotion.maxUses != null ? `limit ${promotion.maxUses} uses` : null,
    promotion.active ? null : 'PAUSED',
  ].filter(Boolean);
  await logActivity({
    actorId: req.user.id,
    entity: 'PROMOTION',
    entityId: promotion.id,
    action: before ? 'UPDATED' : 'CREATED',
    message: `${inf.user.name} → "${product.title}": ${summary.join(', ')}`,
  });
  res.json({ promotion });
});

router.delete('/:id/promotions/:productId', async (req, res) => {
  const promo = await prisma.promotion.findUnique({
    where: { influencerId_productId: { influencerId: req.params.id, productId: req.params.productId } },
    include: { product: { select: { title: true } }, influencer: { include: { user: { select: { name: true } } } } },
  });
  if (!promo) throw notFound();
  // Keep the history of codes that already sold something: pause them instead
  const sold = await prisma.order.count({ where: { promotionId: promo.id, status: { in: ['PAID', 'REFUNDED'] } } });
  if (sold) throw new HttpError(400, `"${promo.product.title}" already has ${sold} sale(s) through ${promo.influencer.user.name}. Pause it instead so the history is kept.`);
  await prisma.promotion.delete({ where: { id: promo.id } });
  await logActivity({
    actorId: req.user.id,
    entity: 'PROMOTION',
    entityId: promo.id,
    action: 'DELETED',
    message: `${promo.influencer.user.name} → "${promo.product.title}" removed${promo.couponCode ? ` (code ${promo.couponCode})` : ''}`,
  });
  res.json({ ok: true });
});

export default router;
