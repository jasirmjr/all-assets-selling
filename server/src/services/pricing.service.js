import { prisma } from '../lib/prisma.js';
import { percentOf } from '../lib/money.js';
import { badRequest } from '../lib/http.js';
import { env } from '../config/env.js';

/** Effective commission % for an influencer on a product (product override > default). */
export async function commissionRateFor(influencer, productId) {
  const promo = await prisma.promotion.findUnique({
    where: { influencerId_productId: { influencerId: influencer.id, productId } },
  });
  return promo?.commissionRate ?? influencer.commissionRate;
}

/** Looks up an active influencer coupon. Returns null if not usable. */
export async function findActiveCoupon(code) {
  if (!code) return null;
  const influencer = await prisma.influencer.findUnique({
    where: { couponCode: code.trim().toUpperCase() },
  });
  if (!influencer || influencer.status !== 'ACTIVE') return null;
  return influencer;
}

/**
 * Finds the influencer a visitor was referred by.
 * Requires a recorded click from this visitor within the referral window,
 * so a "ref" value can't simply be invented at checkout.
 */
async function findReferrer(refCode, visitorId) {
  if (!refCode || !visitorId) return null;
  const influencer = await prisma.influencer.findUnique({ where: { code: refCode.toUpperCase() } });
  if (!influencer || influencer.status !== 'ACTIVE') return null;
  const since = new Date(Date.now() - env.referralWindowDays * 86400000);
  const click = await prisma.click.findFirst({
    where: { influencerId: influencer.id, visitorId, createdAt: { gte: since } },
    select: { id: true },
  });
  return click ? influencer : null;
}

/**
 * Single source of truth for what a buyer pays and who earns commission.
 * Price: the product's actual price, or its offer price when the buyer applies
 * any active influencer's coupon (the offer price is set per product by the admin).
 * Attribution rule: coupon wins over link; otherwise last referral link.
 */
export async function quote({ product, couponCode, refCode, visitorId }) {
  const listPrice = product.price;
  let influencer = null;
  let source = 'DIRECT';
  let amount = listPrice;

  if (couponCode) {
    influencer = await findActiveCoupon(couponCode);
    if (!influencer) throw badRequest('This coupon code is not valid');
    source = 'COUPON';
    if (product.couponPrice && product.couponPrice < listPrice) amount = product.couponPrice;
  } else {
    influencer = await findReferrer(refCode, visitorId);
    if (influencer) source = 'LINK';
  }

  amount = Math.max(amount, 100); // Razorpay minimum is ₹1
  const commissionRate = influencer ? await commissionRateFor(influencer, product.id) : 0;

  return {
    listPrice,
    discountAmount: listPrice - amount,
    amount,
    influencer,
    source,
    couponCode: source === 'COUPON' ? influencer.couponCode : null,
    commissionRate,
    commissionAmount: percentOf(amount, commissionRate),
  };
}
