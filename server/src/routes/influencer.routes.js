// Endpoints for the logged-in influencer's own dashboard. Everything is scoped to req.influencer.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { parse } from '../lib/http.js';
import { requireAuth, requireInfluencer } from '../middleware/auth.js';
import { dateRange, trackingReport } from '../services/stats.service.js';
import { influencerDaily, influencerStatement } from '../services/ledger.service.js';
import { listPromotions } from '../services/promotion.service.js';

const router = Router();
router.use(requireAuth, requireInfluencer);

const maskBuyer = (email, phone) => {
  if (!email) return phone ? `******${String(phone).slice(-4)}` : '—';
  const [user, domain] = email.split('@');
  return `${user.slice(0, 2)}${'*'.repeat(Math.max(1, user.length - 2))}@${domain}`;
};

router.get('/dashboard', async (req, res) => {
  const inf = req.influencer;
  const [report, promotions, allTime] = await Promise.all([
    trackingReport({ influencerId: inf.id, range: dateRange(req.query) }),
    // Every pack assigned to them, including paused / expired ones, so they can see why a code stopped
    listPromotions({ influencerId: inf.id, product: { status: 'ACTIVE' } }),
    trackingReport({ influencerId: inf.id }),
  ]);
  const perProduct = new Map(report.products.map((p) => [p.productId, p]));

  res.json({
    profile: {
      name: req.user.name,
      code: inf.code,
      status: inf.status,
      commissionRate: inf.commissionRate,
      couponCodes: [...new Set(promotions.filter((p) => p.couponCode).map((p) => p.couponCode))].sort(),
    },
    stats: report.influencers[0],
    balance: allTime.influencers[0].balance,
    promotions: promotions.map((p) => ({
      productId: p.productId,
      title: p.product.title,
      slug: p.product.slug,
      price: p.product.price,
      thumbnail: p.product.thumbnail,
      previewVideo: p.product.previewVideo,
      active: p.active,
      state: p.state,
      couponCode: p.couponCode,
      couponPrice: p.buyerPrice,
      startsAt: p.startsAt,
      endsAt: p.endsAt,
      maxUses: p.maxUses,
      uses: p.uses,
      usesLeft: p.usesLeft,
      commissionRate: p.effectiveRate,
      allTime: p.stats,
      stats: perProduct.get(p.productId) || null,
    })),
  });
});

router.get('/sales', async (req, res) => {
  const orders = await prisma.order.findMany({
    where: {
      influencerId: req.influencer.id,
      status: { in: ['PAID', 'REFUNDED'] },
      paidAt: dateRange(req.query),
    },
    include: { product: { select: { title: true } } },
    orderBy: { paidAt: 'desc' },
    take: 500,
  });
  res.json({
    sales: orders.map((o) => ({
      id: o.id,
      date: o.paidAt || o.createdAt,
      product: o.product.title,
      customer: maskBuyer(o.customerEmail, o.customerPhone),
      source: o.source,
      amount: o.amount,
      commissionRate: o.commissionRate,
      commissionAmount: o.status === 'PAID' ? o.commissionAmount : 0,
      originalCommission: o.commissionAmount,
      status: o.status,
      refundedAt: o.refundedAt,
      refundReason: o.refundReason,
    })),
  });
});

router.get('/payouts', async (req, res) => {
  const [payouts, report] = await Promise.all([
    prisma.payout.findMany({ where: { influencerId: req.influencer.id }, orderBy: { paidAt: 'desc' } }),
    trackingReport({ influencerId: req.influencer.id }),
  ]);
  res.json({ payouts, balance: report.influencers[0].balance });
});

/** Full statement: every commission, reversal and payout with a running balance. */
router.get('/statement', async (req, res) => {
  res.json(await influencerStatement(req.influencer.id, dateRange(req.query)));
});

/** Day-by-day clicks, visitors, sales and commission. */
router.get('/performance', async (req, res) => {
  res.json({ days: await influencerDaily(req.influencer.id, dateRange(req.query)) });
});

router.get('/profile', (req, res) => {
  const i = req.influencer;
  res.json({
    profile: {
      name: req.user.name,
      email: req.user.email,
      phone: i.phone,
      instagram: i.instagram,
      youtube: i.youtube,
      payoutMethod: i.payoutMethod,
      upiId: i.upiId,
      bankDetails: i.bankDetails,
    },
  });
});

router.patch('/profile', async (req, res) => {
  const opt = z.string().trim().max(1000).optional().nullable().transform((v) => v || null);
  const data = parse(
    z.object({
      name: z.string().trim().min(2).optional(),
      phone: opt,
      instagram: opt,
      youtube: opt,
      payoutMethod: z.enum(['UPI', 'BANK']).optional().nullable(),
      upiId: opt,
      bankDetails: opt,
    }),
    req.body,
  );
  const { name, ...influencer } = data;
  await prisma.influencer.update({
    where: { id: req.influencer.id },
    data: { ...influencer, user: name ? { update: { name } } : undefined },
  });
  res.json({ ok: true });
});

export default router;
