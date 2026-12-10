import { prisma } from '../lib/prisma.js';

/** Builds a Prisma date filter from ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive). */
export function dateRange(query) {
  const range = {};
  if (query.from) range.gte = new Date(`${query.from}T00:00:00`);
  if (query.to) range.lte = new Date(`${query.to}T23:59:59.999`);
  return Object.keys(range).length ? range : undefined;
}

const emptyRow = () => ({
  clicks: 0,
  visitors: new Set(),
  checkouts: 0,
  sales: 0,
  couponSales: 0,
  linkSales: 0,
  revenue: 0,
  discount: 0,
  commission: 0,
});

function finalize(row) {
  const uniqueVisitors = row.visitors.size;
  const { visitors: _v, ...rest } = row;
  return {
    ...rest,
    uniqueVisitors,
    // Conversion = paid sales / unique visitors (coupon sales can happen without a click,
    // so this is capped at 100% to stay readable)
    conversionRate: uniqueVisitors ? Math.min(100, (row.sales / uniqueVisitors) * 100) : 0,
    avgOrderValue: row.sales ? Math.round(row.revenue / row.sales) : 0,
  };
}

/** Lifetime commission earned (paid orders) vs paid out, per influencer. */
export async function balances(influencerId) {
  const where = influencerId ? { influencerId } : { influencerId: { not: null } };
  const [earned, paid] = await Promise.all([
    prisma.order.groupBy({
      by: ['influencerId'],
      where: { ...where, status: 'PAID' },
      _sum: { commissionAmount: true },
    }),
    prisma.payout.groupBy({
      by: ['influencerId'],
      where: { ...(influencerId ? { influencerId } : {}), status: 'PAID' },
      _sum: { amount: true },
    }),
  ]);
  const map = new Map();
  const get = (id) => map.get(id) || map.set(id, { earned: 0, paid: 0 }).get(id);
  earned.forEach((e) => (get(e.influencerId).earned = e._sum.commissionAmount || 0));
  paid.forEach((p) => (get(p.influencerId).paid = p._sum.amount || 0));
  for (const b of map.values()) b.pending = b.earned - b.paid;
  return map;
}

/**
 * Full tracking report.
 * Returns per-influencer rows and per influencer×product rows for the date range.
 */
export async function trackingReport({ range, influencerId } = {}) {
  const infFilter = influencerId ? { influencerId } : {};

  const [influencers, clicks, orders, bal] = await Promise.all([
    prisma.influencer.findMany({
      where: influencerId ? { id: influencerId } : undefined,
      include: { user: { select: { name: true, email: true } }, promotions: { select: { couponCode: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.click.findMany({
      where: { ...infFilter, createdAt: range },
      select: { influencerId: true, productId: true, visitorId: true },
    }),
    prisma.order.findMany({
      where: { ...infFilter, influencerId: influencerId || { not: null }, createdAt: range },
      select: {
        influencerId: true,
        productId: true,
        status: true,
        source: true,
        amount: true,
        discountAmount: true,
        commissionAmount: true,
      },
    }),
    balances(influencerId),
  ]);

  const byInf = new Map();
  const byPair = new Map();
  const rowFor = (map, key) => map.get(key) || map.set(key, emptyRow()).get(key);

  for (const c of clicks) {
    for (const row of [rowFor(byInf, c.influencerId), c.productId && rowFor(byPair, `${c.influencerId}|${c.productId}`)]) {
      if (!row) continue;
      row.clicks++;
      row.visitors.add(c.visitorId);
    }
  }
  for (const o of orders) {
    for (const row of [rowFor(byInf, o.influencerId), rowFor(byPair, `${o.influencerId}|${o.productId}`)]) {
      row.checkouts++;
      if (o.status !== 'PAID') continue;
      row.sales++;
      row.revenue += o.amount;
      row.discount += o.discountAmount;
      row.commission += o.commissionAmount;
      if (o.source === 'COUPON') row.couponSales++;
      else row.linkSales++;
    }
  }

  const influencerRows = influencers.map((inf) => ({
    influencerId: inf.id,
    name: inf.user.name,
    email: inf.user.email,
    code: inf.code,
    couponCodes: [...new Set(inf.promotions.map((p) => p.couponCode).filter(Boolean))].sort(),
    status: inf.status,
    commissionRate: inf.commissionRate,
    ...finalize(byInf.get(inf.id) || emptyRow()),
    balance: bal.get(inf.id) || { earned: 0, paid: 0, pending: 0 },
  }));

  const productIds = [...new Set([...byPair.keys()].map((k) => k.split('|')[1]))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, title: true },
  });
  const productTitle = new Map(products.map((p) => [p.id, p.title]));
  const infName = new Map(influencers.map((i) => [i.id, i.user.name]));

  const productRows = [...byPair.entries()]
    .map(([key, row]) => {
      const [infId, productId] = key.split('|');
      return {
        influencerId: infId,
        influencerName: infName.get(infId) || '—',
        productId,
        productTitle: productTitle.get(productId) || '(deleted product)',
        ...finalize(row),
      };
    })
    .filter((r) => infName.has(r.influencerId))
    .sort((a, b) => b.revenue - a.revenue || b.clicks - a.clicks);

  const totals = influencerRows.reduce(
    (t, r) => {
      for (const k of ['clicks', 'uniqueVisitors', 'checkouts', 'sales', 'revenue', 'commission']) t[k] += r[k];
      t.pending += r.balance.pending;
      t.paid += r.balance.paid;
      return t;
    },
    { clicks: 0, uniqueVisitors: 0, checkouts: 0, sales: 0, revenue: 0, commission: 0, pending: 0, paid: 0 },
  );
  totals.conversionRate = totals.uniqueVisitors ? Math.min(100, (totals.sales / totals.uniqueVisitors) * 100) : 0;

  return { influencers: influencerRows, products: productRows, totals };
}
