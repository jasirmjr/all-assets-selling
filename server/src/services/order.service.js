import { prisma } from '../lib/prisma.js';
import { sendOrderReceipt } from './email.service.js';

/** Razorpay uses this placeholder when no email was collected */
const PLACEHOLDER_EMAILS = ['void@razorpay.com'];

/**
 * Marks an order paid. Idempotent: safe to call from both the browser
 * verification call and the Razorpay webhook (whichever arrives first wins).
 * `payment` = Razorpay payment entity (optional) — we copy the buyer's email/phone from it.
 */
export async function markOrderPaid(razorpayOrderId, razorpayPaymentId, payment = null) {
  await prisma.order.updateMany({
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
  return order;
}
