// Influencer x pack assignments ("promotions") with everything needed to monitor them:
// live coupon state, what the buyer pays, effective commission, usage and sales.
import { prisma } from '../lib/prisma.js';
import { commissionRateOf, couponPriceFor, couponState, couponUses } from './pricing.service.js';

export const promotionInclude = {
  product: { select: { id: true, title: true, slug: true, price: true, couponPrice: true, status: true, thumbnail: true, previewVideo: true } },
  influencer: { select: { id: true, code: true, status: true, commissionRate: true, user: { select: { name: true } } } },
};

/** Paid sales per promotion, split by coupon and link. */
async function salesByPromotion(ids) {
  if (!ids.length) return new Map();
  const rows = await prisma.order.groupBy({
    by: ['promotionId', 'source'],
    where: { promotionId: { in: ids }, status: 'PAID' },
    _count: true,
    _sum: { amount: true, commissionAmount: true, discountAmount: true },
  });
  const map = new Map();
  for (const r of rows) {
    const s = map.get(r.promotionId) || { sales: 0, couponSales: 0, linkSales: 0, revenue: 0, commission: 0, discount: 0 };
    s.sales += r._count;
    if (r.source === 'COUPON') s.couponSales += r._count;
    else s.linkSales += r._count;
    s.revenue += r._sum.amount || 0;
    s.commission += r._sum.commissionAmount || 0;
    s.discount += r._sum.discountAmount || 0;
    map.set(r.promotionId, s);
  }
  return map;
}

/** Link clicks per influencer x pack. */
async function clicksByPair(promos) {
  if (!promos.length) return new Map();
  const rows = await prisma.click.groupBy({
    by: ['influencerId', 'productId'],
    where: { influencerId: { in: [...new Set(promos.map((p) => p.influencerId))] }, productId: { in: [...new Set(promos.map((p) => p.productId))] } },
    _count: true,
  });
  return new Map(rows.map((r) => [`${r.influencerId}|${r.productId}`, r._count]));
}

/** Adds state, buyerPrice, effective commissionRate, uses and sales stats to loaded promotions. */
export async function describePromotions(promos) {
  const ids = promos.map((p) => p.id);
  const [uses, sales, clicks] = await Promise.all([couponUses(ids), salesByPromotion(ids), clicksByPair(promos)]);
  const empty = { sales: 0, couponSales: 0, linkSales: 0, revenue: 0, commission: 0, discount: 0 };
  return promos.map((p) => {
    const used = uses.get(p.id) || 0;
    return {
      ...p,
      state: couponState(p, used),
      buyerPrice: p.couponCode ? couponPriceFor(p, p.product) : null,
      effectiveRate: commissionRateOf(p, p.influencer),
      uses: used,
      usesLeft: p.maxUses != null ? Math.max(0, p.maxUses - used) : null,
      clicks: clicks.get(`${p.influencerId}|${p.productId}`) || 0,
      stats: sales.get(p.id) || empty,
    };
  });
}

/** All promotions matching `where`, described. */
export async function listPromotions(where = {}) {
  const promos = await prisma.promotion.findMany({
    where,
    include: promotionInclude,
    orderBy: [{ createdAt: 'asc' }],
  });
  return describePromotions(promos);
}
