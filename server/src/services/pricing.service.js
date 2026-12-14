import { prisma } from '../lib/prisma.js';
import { percentOf } from '../lib/money.js';
import { badRequest } from '../lib/http.js';
import { env } from '../config/env.js';
import { adPriceFor, findActiveAdOffer } from './adOffer.service.js';

export const normalizeCode = (code) => String(code || '').trim().toUpperCase();

/** Paid coupon sales per promotion (what usage limits count). */
export async function couponUses(promotionIds) {
  if (!promotionIds?.length) return new Map();
  const rows = await prisma.order.groupBy({
    by: ['promotionId'],
    where: { promotionId: { in: promotionIds }, source: 'COUPON', status: 'PAID' },
    _count: true,
  });
  return new Map(rows.map((r) => [r.promotionId, r._count]));
}

/**
 * Where a promotion's coupon stands right now. One of:
 * ACTIVE, PAUSED, SCHEDULED, EXPIRED, LIMIT_REACHED, NO_COUPON,
 * INFLUENCER_INACTIVE (pending/suspended), PACK_INACTIVE (draft/archived).
 * `promo` needs influencer.status and product.status loaded.
 */
export function couponState(promo, uses = 0, now = new Date()) {
  if (promo.influencer && promo.influencer.status !== 'ACTIVE') return 'INFLUENCER_INACTIVE';
  if (promo.product && promo.product.status !== 'ACTIVE') return 'PACK_INACTIVE';
  if (!promo.active) return 'PAUSED';
  if (!promo.couponCode) return 'NO_COUPON';
  if (promo.startsAt && promo.startsAt > now) return 'SCHEDULED';
  if (promo.endsAt && promo.endsAt < now) return 'EXPIRED';
  if (promo.maxUses != null && uses >= promo.maxUses) return 'LIMIT_REACHED';
  return 'ACTIVE';
}

/** What a buyer pays with this promotion's coupon on this pack. */
export function couponPriceFor(promo, product) {
  const offer = promo.couponPrice ?? product.couponPrice;
  return offer != null && offer < product.price ? offer : product.price;
}

/** Effective commission % for a promotion (pack override > influencer default). */
export const commissionRateOf = (promo, influencer) => promo?.commissionRate ?? influencer.commissionRate;

const COUPON_ERRORS = {
  PAUSED: 'This coupon code is not active',
  INFLUENCER_INACTIVE: 'This coupon code is not active',
  PACK_INACTIVE: 'This coupon code is not active',
  SCHEDULED: 'This coupon code is not active yet',
  EXPIRED: 'This coupon code has expired',
  LIMIT_REACHED: 'This coupon code has reached its usage limit',
};

/**
 * Finds the promotion a coupon code unlocks on this exact pack, or throws a buyer-friendly error.
 * A code only works on the packs the admin assigned it to.
 */
export async function findCouponPromotion(rawCode, product) {
  const code = normalizeCode(rawCode);
  if (!code) throw badRequest('Enter a coupon code');
  const promo = await prisma.promotion.findFirst({
    where: { couponCode: code, productId: product.id },
    include: { influencer: true },
  });
  if (!promo) {
    const elsewhere = await prisma.promotion.findFirst({ where: { couponCode: code }, select: { id: true } });
    throw badRequest(elsewhere ? "This coupon code can't be used on this pack" : 'This coupon code is not valid');
  }
  const uses = promo.maxUses != null ? (await couponUses([promo.id])).get(promo.id) || 0 : 0;
  const state = couponState({ ...promo, product }, uses);
  if (state !== 'ACTIVE') throw badRequest(COUPON_ERRORS[state] || 'This coupon code is not valid');
  return promo;
}

/**
 * The influencer a visitor was referred by, if their link may earn on this pack.
 * Needs a recorded click from this visitor within the referral window (so "ref" can't be invented
 * at checkout) AND an active promotion of this pack by that influencer.
 */
async function findReferralPromotion(refCode, visitorId, product) {
  if (!refCode || !visitorId) return null;
  const influencer = await prisma.influencer.findUnique({ where: { code: normalizeCode(refCode) } });
  if (!influencer || influencer.status !== 'ACTIVE') return null;
  const since = new Date(Date.now() - env.referralWindowDays * 86400000);
  const click = await prisma.click.findFirst({
    where: { influencerId: influencer.id, visitorId, createdAt: { gte: since } },
    select: { id: true },
  });
  if (!click) return null;
  const promo = await prisma.promotion.findUnique({
    where: { influencerId_productId: { influencerId: influencer.id, productId: product.id } },
  });
  return promo?.active ? { ...promo, influencer } : null;
}

/**
 * Single source of truth for what a buyer pays and who earns commission.
 * Coupon: only on packs it is assigned to; price = that assignment's price (or the pack's offer price).
 * Ad link (/?offer=CODE): the pack's offer price, no code to type, no commission.
 * Link: full price; commission only if the influencer actively promotes this pack.
 * A coupon wins over an ad link, and an ad link wins over an influencer link.
 */
export async function quote({ product, couponCode, adCode, refCode, visitorId }) {
  const listPrice = product.price;
  let promo = null;
  let source = 'DIRECT';
  let amount = listPrice;
  let ad = null;

  if (couponCode) {
    promo = await findCouponPromotion(couponCode, product);
    source = 'COUPON';
    amount = couponPriceFor(promo, product);
  } else {
    const adPrice = adCode ? adPriceFor(product) : null;
    ad = adPrice != null ? await findActiveAdOffer(adCode) : null;
    if (ad) {
      source = 'AD';
      amount = adPrice;
    } else {
      promo = await findReferralPromotion(refCode, visitorId, product);
      if (promo) source = 'LINK';
    }
  }

  amount = Math.max(amount, 100); // Razorpay minimum is ₹1
  const influencer = promo?.influencer || null;
  const commissionRate = influencer ? commissionRateOf(promo, influencer) : 0;

  return {
    listPrice,
    discountAmount: listPrice - amount,
    amount,
    influencer,
    promotionId: promo?.id ?? null,
    source,
    couponCode: source === 'COUPON' ? promo.couponCode : source === 'AD' ? ad.code : null,
    commissionRate,
    commissionAmount: percentOf(amount, commissionRate),
  };
}
