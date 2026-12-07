import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { dateRange } from '../../services/stats.service.js';
import { logActivity } from '../../services/activity.service.js';
import { resendOrderReceipt } from '../../services/email.service.js';

const router = Router();

router.get('/', async (req, res) => {
  const { status, influencerId, productId, q } = req.query;
  const where = { createdAt: dateRange(req.query) };
  if (status) where.status = String(status);
  if (influencerId) where.influencerId = influencerId === 'none' ? null : String(influencerId);
  if (productId) where.productId = String(productId);
  if (q) {
    where.OR = [
      { customerEmail: { contains: String(q).toLowerCase() } },
      { customerName: { contains: String(q), mode: 'insensitive' } },
      { customerPhone: { contains: String(q) } },
      { razorpayPaymentId: { contains: String(q) } },
    ];
  }
  const orders = await prisma.order.findMany({
    where,
    include: {
      product: { select: { title: true } },
      influencer: { select: { code: true, user: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  res.json({ orders });
});

/** Mark a paid order refunded (reverses the influencer's commission automatically). */
router.patch('/:id', async (req, res) => {
  const { status, reason } = parse(
    z.object({ status: z.enum(['PAID', 'REFUNDED']), reason: z.string().trim().max(500).optional() }),
    req.body,
  );
  const before = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!before) throw notFound('Order not found');
  const allowed = { REFUNDED: 'PAID', PAID: 'REFUNDED' }; // new status -> required current status
  if (before.status !== allowed[status]) throw new HttpError(400, `A ${before.status.toLowerCase()} order can't be marked ${status.toLowerCase()}`);
  const order = await prisma.order.update({
    where: { id: before.id },
    data:
      status === 'REFUNDED'
        ? { status, refundedAt: new Date(), refundReason: reason || null }
        : { status, refundedAt: null, refundReason: null },
  });
  await logActivity({
    actorId: req.user.id,
    entity: 'ORDER',
    entityId: order.id,
    action: status,
    message: `Order ${order.id.slice(-8)} (${order.customerEmail || order.customerPhone || 'no contact'}) ${
      status === 'REFUNDED' ? `refunded${reason ? `: ${reason}` : ''}` : 'refund undone, marked paid again'
    }`,
  });
  res.json({ order });
});

/** Resend the receipt + download link (optionally to a corrected email address). */
router.post('/:id/email', async (req, res) => {
  const { email } = parse(z.object({ email: z.string().trim().email().optional() }), req.body);
  let order;
  try {
    order = await resendOrderReceipt(req.params.id, email);
  } catch (e) {
    throw new HttpError(400, e.message);
  }
  await logActivity({
    actorId: req.user.id,
    entity: 'ORDER',
    entityId: order.id,
    action: 'EMAIL',
    message: `Download link emailed to ${order.customerEmail} for order ${order.id.slice(-8)}`,
  });
  res.json({ order });
});

export default router;
