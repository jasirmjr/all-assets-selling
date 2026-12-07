import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { sendMail } from '../lib/mailer.js';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// The email links to the order page (not the raw file URL), which only works for paid orders
// and stops working if the order is refunded.
const orderLink = (order) => `${env.clientUrl}/order/${order.downloadToken}`;

function layout(title, bodyHtml) {
  const support = env.supportEmail
    ? `Questions? Reply to this email or write to <a href="mailto:${esc(env.supportEmail)}" style="color:#52525b">${esc(env.supportEmail)}</a>.`
    : 'Questions? Just reply to this email.';
  return `<!DOCTYPE html><html><body style="margin:0;background:#f6f4fb;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#18181b">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;padding:32px">
<tr><td>
<p style="margin:0 0 24px;font-weight:600;font-size:15px">${esc(env.storeName)}</p>
<h1 style="margin:0 0 12px;font-size:22px">${esc(title)}</h1>
${bodyHtml}
<p style="margin:32px 0 0;font-size:13px;color:#71717a">${support}</p>
</td></tr></table></td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px">${esc(label)}</a>`;

function receiptEmail(order) {
  const link = orderLink(order);
  const name = order.customerName ? ` ${order.customerName.split(' ')[0]}` : '';
  const discount = order.discountAmount
    ? `<tr><td style="padding:4px 0;color:#71717a">Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ''}</td><td align="right" style="padding:4px 0">-${rupees(order.discountAmount)}</td></tr>`
    : '';
  const html = layout(
    `Thanks for your purchase${esc(name)}!`,
    `<p style="margin:0 0 20px;color:#52525b;line-height:1.5">Your payment was successful. Download your files any time from the link below. Keep this email, it's your permanent download link.</p>
<p style="margin:0 0 28px">${button(link, 'Download your files')}</p>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e4e4e7;padding-top:12px">
<tr><td style="padding:4px 0;font-weight:600">${esc(order.product.title)}</td><td align="right" style="padding:4px 0">${rupees(order.listPrice)}</td></tr>
${discount}
<tr><td style="padding:8px 0 4px;font-weight:600;border-top:1px solid #e4e4e7">Paid</td><td align="right" style="padding:8px 0 4px;font-weight:600;border-top:1px solid #e4e4e7">${rupees(order.amount)}</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#a1a1aa">Order ${esc(order.id.slice(-8).toUpperCase())}${order.razorpayPaymentId ? ` · Payment ${esc(order.razorpayPaymentId)}` : ''}</p>
<p style="margin:16px 0 0;font-size:12px;color:#a1a1aa">Button not working? Copy this link: ${esc(link)}</p>`,
  );
  const text = `Thanks for your purchase${name}!

${order.product.title}
Paid: ${rupees(order.amount)}

Download your files: ${link}

Keep this email, it's your permanent download link.
Order ${order.id.slice(-8).toUpperCase()}`;
  return { subject: `Your download: ${order.product.title}`, html, text };
}

/**
 * Sends the receipt + download link for a paid order, once.
 * Safe to call from both the browser verification and the Razorpay webhook:
 * the emailSentAt claim makes sure only one of them sends.
 * Never throws (a failed email must not fail the payment); returns true if sent.
 */
export async function sendOrderReceipt(orderId) {
  const claimed = await prisma.order.updateMany({
    where: { id: orderId, status: 'PAID', emailSentAt: null, customerEmail: { not: null } },
    data: { emailSentAt: new Date() },
  });
  if (!claimed.count) return false;

  try {
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { product: true } });
    await sendMail({ to: order.customerEmail, ...receiptEmail(order) });
    return true;
  } catch (err) {
    console.error(`Receipt email failed for order ${orderId}:`, err.message);
    await prisma.order.update({ where: { id: orderId }, data: { emailSentAt: null } }).catch(() => {});
    return false;
  }
}

/** Admin "resend": sends the receipt again (optionally to a corrected email). Throws on failure. */
export async function resendOrderReceipt(orderId, toEmail) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { product: true } });
  if (!order || order.status !== 'PAID') throw new Error('Only paid orders can be emailed');
  const to = (toEmail || order.customerEmail || '').toLowerCase();
  if (!to) throw new Error('This order has no email address');
  await sendMail({ to, ...receiptEmail({ ...order, customerEmail: to }) });
  return prisma.order.update({ where: { id: orderId }, data: { emailSentAt: new Date(), customerEmail: to } });
}

/** "Lost your download?": emails every paid order for this address in one message. */
export async function sendOrderLinksTo(email) {
  const orders = await prisma.order.findMany({
    where: { customerEmail: email.toLowerCase(), status: 'PAID' },
    include: { product: { select: { title: true } } },
    orderBy: { paidAt: 'desc' },
    take: 50,
  });
  if (!orders.length) return false;

  const rows = orders
    .map(
      (o) =>
        `<tr><td style="padding:10px 0;border-top:1px solid #e4e4e7">${esc(o.product.title)}</td><td align="right" style="padding:10px 0;border-top:1px solid #e4e4e7"><a href="${esc(orderLink(o))}" style="color:#7c3aed;font-weight:600">Download</a></td></tr>`,
    )
    .join('');
  const html = layout(
    'Your downloads',
    `<p style="margin:0 0 20px;color:#52525b;line-height:1.5">Here are the download links for everything you've bought with this email address.</p>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}</table>`,
  );
  const text = `Your downloads\n\n${orders.map((o) => `${o.product.title}\n${orderLink(o)}`).join('\n\n')}`;
  await sendMail({ to: email, subject: `Your downloads from ${env.storeName}`, html, text });
  return true;
}
