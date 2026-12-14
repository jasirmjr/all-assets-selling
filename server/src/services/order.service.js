import { prisma } from '../lib/prisma.js';
import { sendOrderReceipt } from './email.service.js';
import { sendPurchaseToMeta } from './meta.service.js';

/** Razorpay uses this placeholder when no email was collected */
const PLACEHOLDER_EMAILS = ['void@razorpay.com'];

/**
 * Marks an order paid. Idempotent: safe to call from both the browser
 * verification call and the Razorpay webhook (whichever arrives first wins).
 * `payment` = Razorpay payment entity (optional) — we copy the buyer's email/phone from it.
 */
export async function markOrderPaid(razorpayOrderId, razorpayPaymentId, payment = null) {
  const { count: newlyPaid } = await prisma.order.updateMany({
    where: { razorpayOrderId, status: { in: ['CREATED', 'FAILED'] } },
    data: { status: 'PAID', razorpayPaymentId, paidAt: new Date() },
  });

  const contact = {};
  if (payment?.email && !PLACEHOLDER_EMAILS.includes(payment.email)) contact.customerEmail = payment.email.toLowerCase();
  if (payment?.contact) contact.customerPhone = String(payment.contact);
  if (payment?.notes?.name) contact.customerName = String(payment.notes.name);
  if (Object.keys(contact).length) {
    await prisma.order.updateMany({ where: { razorpayOrderId }, data: contact });
  }

  const order = await prisma.order.findUnique({ where: { razorpayOrderId } });
  // Email the receipt + download link (sent once). Awaited because serverless hosts like Vercel
  // may stop the function right after the response; sendOrderReceipt never throws on email errors.
  if (order?.status === 'PAID') await sendOrderReceipt(order.id).catch((e) => console.error('receipt email', e));
  // Tell Meta about the sale once, the first time the order turns PAID (never throws)
  if (newlyPaid && order?.status === 'PAID') await sendPurchaseToMeta(order);
  return order;
}

/**
 * Loads all active (PAID) purchases matching a verified buyer email and/or local download tokens.
 * Refunds are automatically excluded because status must be PAID.
 */
export async function loadOwnedMap({ email = null, tokens = [] } = {}) {
  const or = [];
  if (email) or.push({ customerEmail: email.toLowerCase() });
  if (tokens.length) or.push({ downloadToken: { in: tokens } });
  if (!or.length) return {};

  const orders = await prisma.order.findMany({
    where: { status: 'PAID', OR: or },
    include: {
      product: { select: { id: true, title: true, slug: true, category: true, downloadUrl: true, howToVideo: true } },
    },
    orderBy: { paidAt: 'desc' },
  });

  const owned = {};
  for (const o of orders) {
    if (owned[o.productId]) continue;
    owned[o.productId] = {
      token: o.downloadToken,
      productId: o.productId,
      title: o.product.title,
      slug: o.product.slug,
      category: o.product.category,
      hasDownload: Boolean(o.product.downloadUrl),
      howToVideo: o.product.howToVideo || null,
      paidAt: o.paidAt,
    };
  }
  return owned;
}
