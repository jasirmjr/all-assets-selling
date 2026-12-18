import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { HttpError, notFound, parse } from '../lib/http.js';
import { razorpay, verifyPaymentSignature, verifyWebhookSignature } from '../lib/razorpay.js';
import { quote } from '../services/pricing.service.js';
import { loadOwnedMap, markOrderPaid } from '../services/order.service.js';
import { sendAlreadyOwned, sendOrderLinksTo } from '../services/email.service.js';
import { saveEventContext, sendCheckoutToMeta } from '../services/meta.service.js';
import { clearBuyerCookie, getBuyerEmailFromCookie, setBuyerCookie, verifyRestoreToken } from '../middleware/auth.js';

const router = Router();

/**
 * Step 1: server calculates the price and creates a Razorpay order.
 * Nothing is asked from the buyer here — Razorpay's popup collects phone/email.
 */
router.post('/checkout/order', rateLimit({ windowMs: 60 * 1000, limit: 20 }), async (req, res) => {
  const data = parse(
    z.object({
      productId: z.string(),
      // Asked before payment so a buyer never pays twice for the same pack
      email: z.string().trim().toLowerCase().email().max(200).optional(),
      couponCode: z.string().trim().max(40).optional(),
      adCode: z.string().trim().max(40).optional(), // from an ad link (/?offer=CODE)
      ref: z.string().max(40).optional(),
      visitorId: z.string().max(64).optional(),
      // Meta Pixel cookies + page, so the sale can be matched to the ad click
      fbp: z.string().max(200).optional(),
      fbc: z.string().max(500).optional(),
      checkoutEventId: z.string().max(64).optional(), // the browser's InitiateCheckout event id
      pageUrl: z.string().max(1000).optional(),
    }),
    req.body,
  );

  const product = await prisma.product.findFirst({ where: { id: data.productId, status: 'ACTIVE' } });
  if (!product) throw notFound('This product is not available');

  // Already bought with this email (through any influencer, link or coupon)? Don't charge again:
  // email them the download link. No new order, so no second commission either.
  if (data.email && (await sendAlreadyOwned(data.email, product.id))) {
    return res.json({ alreadyOwned: true, email: data.email, emailTestMode: env.emailTestMode });
  }

  const q = await quote({
    product,
    couponCode: data.couponCode || null,
    adCode: data.adCode || null,
    refCode: data.ref,
    visitorId: data.visitorId,
  });

  // Server copy of the browser's InitiateCheckout, sent while Razorpay creates the order
  const metaCheckout = sendCheckoutToMeta({
    eventId: data.checkoutEventId,
    product,
    amount: q.amount,
    email: data.email,
    visitorId: data.visitorId,
    fbp: data.fbp,
    fbc: data.fbc,
    ip: req.ip,
    userAgent: req.get('user-agent')?.slice(0, 500),
    sourceUrl: data.pageUrl,
  });

  const receipt = `rcpt_${crypto.randomBytes(8).toString('hex')}`;
  const rzpOrder = razorpay
    ? await razorpay.orders
        .create({
          amount: q.amount,
          currency: 'INR',
          receipt,
          notes: { productId: product.id, influencer: q.influencer?.code || '' },
        })
        .catch((err) => {
          // The SDK rejects with a plain object ({ statusCode, error: { description } }), not an Error.
          // A 401 here means Razorpay refused our key id/secret, not that the buyer did anything wrong.
          console.error('Razorpay order failed:', err?.statusCode, err?.error?.description || err);
          throw new HttpError(502, 'Payments are temporarily unavailable. Please try again later.');
        })
    : { id: `test_order_${crypto.randomBytes(8).toString('hex')}` };

  const order = await prisma.order.create({
    data: {
      productId: product.id,
      influencerId: q.influencer?.id ?? null,
      promotionId: q.promotionId,
      source: q.source,
      couponCode: q.couponCode,
      visitorId: data.visitorId,
      customerEmail: data.email ?? null,
      listPrice: q.listPrice,
      discountAmount: q.discountAmount,
      amount: q.amount,
      commissionRate: q.commissionRate,
      commissionAmount: q.commissionAmount,
      razorpayOrderId: rzpOrder.id,
      // Unguessable: this token is the only key to the order page and the download
      downloadToken: crypto.randomBytes(24).toString('base64url'),
    },
  });

  await saveEventContext(order.id, {
    fbp: data.fbp,
    fbc: data.fbc,
    ip: req.ip,
    userAgent: req.get('user-agent')?.slice(0, 500),
    sourceUrl: data.pageUrl,
  });
  await metaCheckout; // never throws; on Vercel the function must finish it before replying

  res.json({
    orderId: order.id,
    razorpayOrderId: rzpOrder.id,
    amount: q.amount,
    currency: 'INR',
    keyId: env.razorpay.keyId,
    testMode: env.paymentTestMode,
    productTitle: product.title,
    email: data.email ?? null,
  });
});

/** Step 2: browser sends back Razorpay's response; we verify the signature. */
router.post('/checkout/verify', rateLimit({ windowMs: 60 * 1000, limit: 20 }), async (req, res) => {
  const data = parse(
    z.object({
      razorpay_order_id: z.string(),
      razorpay_payment_id: z.string(),
      razorpay_signature: z.string(),
    }),
    req.body,
  );
  const valid =
    !env.paymentTestMode &&
    verifyPaymentSignature({
      orderId: data.razorpay_order_id,
      paymentId: data.razorpay_payment_id,
      signature: data.razorpay_signature,
    });
  if (!valid) throw new HttpError(400, 'Payment verification failed');

  // Get the buyer's email/phone that they entered in the Razorpay popup
  const payment = await razorpay.payments.fetch(data.razorpay_payment_id).catch(() => null);
  const order = await markOrderPaid(data.razorpay_order_id, data.razorpay_payment_id, payment);
  if (!order) throw notFound('Order not found');
  res.json({ token: order.downloadToken });
});

/**
 * Completes a payment without Razorpay: local development, or a trial deploy with ALLOW_TEST_PAYMENTS=true.
 * Off as soon as Razorpay keys are set.
 */
router.post('/checkout/test-pay', async (req, res) => {
  const allowed = env.paymentTestMode && (!env.isProd || process.env.ALLOW_TEST_PAYMENTS === 'true');
  if (!allowed) throw new HttpError(404, 'Not found');
  const { razorpayOrderId, email } = parse(
    z.object({ razorpayOrderId: z.string(), email: z.string().trim().email().optional() }),
    req.body,
  );
  // Stands in for the email the buyer would type into the Razorpay popup
  const order = await markOrderPaid(razorpayOrderId, `test_pay_${Date.now()}`, email ? { email } : null);
  if (!order) throw notFound('Order not found');
  res.json({ token: order.downloadToken });
});

router.post('/checkout/failed', async (req, res) => {
  const { razorpayOrderId } = parse(z.object({ razorpayOrderId: z.string() }), req.body);
  await prisma.order.updateMany({
    where: { razorpayOrderId, status: 'CREATED' },
    data: { status: 'FAILED' },
  });
  res.json({ ok: true });
});

/** Order summary for the thank-you page (the token is the secret). */
router.get('/orders/:token', rateLimit({ windowMs: 60 * 1000, limit: 60 }), async (req, res) => {
  const order = await prisma.order.findUnique({
    where: { downloadToken: req.params.token },
    include: { product: { select: { id: true, slug: true, title: true, thumbnail: true, downloadUrl: true, howToVideo: true } } },
  });
  if (!order) throw notFound('Order not found');
  const paid = order.status === 'PAID';
  res.json({
    order: {
      eventId: order.id, // Meta Purchase event id, shared with the server's Conversions API copy
      status: order.status,
      productId: order.product.id,
      productSlug: order.product.slug,
      productTitle: order.product.title,
      // Tutorial only for paid orders
      howToVideo: paid ? order.product.howToVideo : null,
      thumbnail: order.product.thumbnail,
      amount: order.amount,
      discountAmount: order.discountAmount,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      emailSent: Boolean(order.emailSentAt),
      paidAt: order.paidAt,
      hasDownload: Boolean(order.product.downloadUrl),
    },
  });
});

/** Returns active (PAID) purchases from the verified buyer cookie and/or local tokens. */
router.post('/orders/owned', rateLimit({ windowMs: 60 * 1000, limit: 30 }), async (req, res) => {
  const { tokens } = parse(
    z.object({ tokens: z.array(z.string().min(1)).max(50).optional().default([]) }),
    req.body,
  );
  const email = getBuyerEmailFromCookie(req);
  const owned = await loadOwnedMap({ email, tokens });
  res.json({ email, owned });
});

/** Verifies an email magic-link token, sets the buyer session cookie, and returns all paid packs. */
router.post('/orders/restore', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 }), async (req, res) => {
  const { token } = parse(z.object({ token: z.string().min(1) }), req.body);
  const email = verifyRestoreToken(token);
  setBuyerCookie(res, email);
  const owned = await loadOwnedMap({ email });
  res.json({ email, owned });
});

/** Clears the buyer session cookie on shared devices. */
router.post('/orders/forget', (_req, res) => {
  clearBuyerCookie(res);
  res.json({ ok: true });
});

/**
 * "Lost your download?": emails the buyer links to everything they bought.
 * Always answers the same way so nobody can use it to check which emails bought something.
 */
router.post('/orders/resend', rateLimit({ windowMs: 15 * 60 * 1000, limit: 5 }), async (req, res) => {
  const { email } = parse(z.object({ email: z.string().trim().email() }), req.body);
  await sendOrderLinksTo(email).catch((e) => console.error('order links email', e.message));
  res.json({ ok: true });
});

/** Secure download: only works for paid orders. */
router.get('/download/:token', rateLimit({ windowMs: 60 * 1000, limit: 30 }), async (req, res) => {
  const order = await prisma.order.findUnique({
    where: { downloadToken: req.params.token },
    include: { product: { select: { downloadUrl: true } } },
  });
  if (!order || order.status !== 'PAID' || !order.product.downloadUrl) throw notFound('Download not available');
  await prisma.order.update({ where: { id: order.id }, data: { downloadCount: { increment: 1 } } });
  res.redirect(order.product.downloadUrl);
});

export default router;

/**
 * Razorpay webhook (needs the RAW body, mounted separately in index.js).
 * Makes sure an order is marked paid even if the buyer closes the tab before step 2.
 */
export async function razorpayWebhook(req, res) {
  if (!verifyWebhookSignature(req.body, req.get('x-razorpay-signature'))) {
    return res.status(400).json({ error: 'Invalid signature' });
  }
  const event = JSON.parse(req.body.toString('utf8'));
  const payment = event?.payload?.payment?.entity;
  if (payment?.order_id) {
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      await markOrderPaid(payment.order_id, payment.id, payment);
    } else if (event.event === 'payment.failed') {
      await prisma.order.updateMany({
        where: { razorpayOrderId: payment.order_id, status: 'CREATED' },
        data: { status: 'FAILED' },
      });
    }
  }
  res.json({ ok: true });
}
