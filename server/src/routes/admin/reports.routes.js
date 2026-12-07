import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { dateRange, trackingReport } from '../../services/stats.service.js';
import { storeTransactions } from '../../services/ledger.service.js';

const router = Router();

/** Dashboard numbers: store-wide totals + daily sales for the chart. */
router.get('/overview', async (req, res) => {
  const range = dateRange(req.query);
  const [paid, direct, report, pendingApprovals, recentOrders, daily] = await Promise.all([
    prisma.order.aggregate({ where: { status: 'PAID', createdAt: range }, _sum: { amount: true }, _count: true }),
    prisma.order.count({ where: { status: 'PAID', influencerId: null, createdAt: range } }),
    trackingReport({ range }),
    prisma.influencer.count({ where: { status: 'PENDING' } }),
    prisma.order.findMany({
      where: { status: 'PAID' },
      include: {
        product: { select: { title: true } },
        influencer: { select: { code: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    prisma.order.findMany({
      where: { status: 'PAID', createdAt: { gte: new Date(Date.now() - 29 * 86400000) } },
      select: { createdAt: true, amount: true },
    }),
  ]);

  // Last 30 days, one bucket per day
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    days.push({ date: d.toISOString().slice(0, 10), revenue: 0, sales: 0 });
  }
  const idx = new Map(days.map((d, i) => [d.date, i]));
  for (const o of daily) {
    const i = idx.get(o.createdAt.toISOString().slice(0, 10));
    if (i !== undefined) {
      days[i].revenue += o.amount;
      days[i].sales++;
    }
  }

  res.json({
    revenue: paid._sum.amount || 0,
    sales: paid._count,
    directSales: direct,
    influencerSales: paid._count - direct,
    tracking: report.totals,
    topInfluencers: [...report.influencers].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    pendingApprovals,
    recentOrders,
    daily: days,
  });
});

/** Every money movement: sales, refunds, influencer payouts. */
router.get('/transactions', async (req, res) => {
  const type = ['SALE', 'REFUND', 'PAYOUT', 'PAYOUT_VOID'].includes(req.query.type) ? req.query.type : undefined;
  res.json(await storeTransactions(dateRange(req.query), { type }));
});

router.get('/tracking', async (req, res) => {
  res.json(await trackingReport({ range: dateRange(req.query) }));
});

router.get('/activity', async (req, res) => {
  const where = req.query.entity ? { entity: String(req.query.entity) } : undefined;
  const logs = await prisma.activityLog.findMany({
    where,
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 300,
  });
  res.json({ logs });
});

export default router;
