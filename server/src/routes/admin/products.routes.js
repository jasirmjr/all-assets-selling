import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';

const router = Router();

export const CATEGORIES = ['CLAUDE_SKILL', 'PREMIERE_PACK', 'AFTER_EFFECTS_PACK', 'LIGHTROOM_LUT', 'OTHER'];
const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;

const optionalText = z
  .string()
  .trim()
  .max(5000)
  .optional()
  .nullable()
  .transform((v) => v || null);

const optionalUrl = optionalText.refine((v) => {
  if (!v) return true;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}, 'must be a valid http(s) URL');

const productSchema = z.object({
  title: z.string().trim().min(2).max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use lowercase letters, numbers and dashes'),
  // A built-in key, or any custom category name the admin types in
  category: z.string().trim().min(1, 'category is required').max(60),
  shortDesc: optionalText,
  description: optionalText,
  price: z.number().int().min(100, 'minimum price is ₹1'), // paise
  compareAtPrice: z.number().int().positive().optional().nullable(),
  couponPrice: z.number().int().min(100, 'minimum offer price is ₹1').optional().nullable(), // paise
  previewVideo: optionalText,
  thumbnail: optionalText,
  downloadUrl: optionalUrl,
  howToVideo: optionalUrl,
  status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']).default('ACTIVE'),
  sortOrder: z.number().int().default(0),
});

router.get('/', async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : undefined;
  const [products, sales] = await Promise.all([
    prisma.product.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] }),
    prisma.order.groupBy({
      by: ['productId'],
      where: { status: 'PAID' },
      _count: true,
      _sum: { amount: true },
    }),
  ]);
  const salesMap = new Map(sales.map((s) => [s.productId, s]));
  res.json({
    products: products.map((p) => ({
      ...p,
      salesCount: salesMap.get(p.id)?._count || 0,
      revenue: salesMap.get(p.id)?._sum.amount || 0,
    })),
  });
});

/** Every category in use (built-in and custom), for the product form's picker. */
router.get('/categories', async (_req, res) => {
  const rows = await prisma.product.findMany({ distinct: ['category'], select: { category: true } });
  const used = rows.map((r) => r.category);
  res.json({ categories: [...new Set([...CATEGORIES, ...used])] });
});

function checkOfferPrice(price, couponPrice) {
  if (couponPrice != null && couponPrice >= price) {
    throw new HttpError(400, 'The offer price must be lower than the actual price');
  }
}

router.post('/', async (req, res) => {
  const data = parse(productSchema, req.body);
  checkOfferPrice(data.price, data.couponPrice);
  const product = await prisma.product.create({ data });
  await logActivity({
    actorId: req.user.id,
    entity: 'PRODUCT',
    entityId: product.id,
    action: 'CREATED',
    message: `Added product "${product.title}" at ${rupees(product.price)}${product.couponPrice ? ` (${rupees(product.couponPrice)} with coupon)` : ''}`,
  });
  res.status(201).json({ product });
});

router.patch('/:id', async (req, res) => {
  const data = parse(productSchema.partial(), req.body);
  const before = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!before) throw notFound('Product not found');
  checkOfferPrice(data.price ?? before.price, data.couponPrice !== undefined ? data.couponPrice : before.couponPrice);
  const product = await prisma.product.update({ where: { id: before.id }, data });

  const changes = [];
  if (data.price !== undefined && data.price !== before.price) {
    changes.push(`price ${rupees(before.price)} → ${rupees(product.price)}`);
  }
  if (data.couponPrice !== undefined && data.couponPrice !== before.couponPrice) {
    const fmt = (v) => (v ? rupees(v) : 'none');
    changes.push(`coupon offer price ${fmt(before.couponPrice)} → ${fmt(product.couponPrice)}`);
  }
  if (data.status && data.status !== before.status) {
    changes.push(`status ${before.status} → ${product.status}`);
  }
  if (data.title && data.title !== before.title) changes.push(`renamed from "${before.title}"`);
  await logActivity({
    actorId: req.user.id,
    entity: 'PRODUCT',
    entityId: product.id,
    action: data.status === 'ARCHIVED' ? 'ARCHIVED' : 'UPDATED',
    message: `Updated "${product.title}"${changes.length ? `: ${changes.join(', ')}` : ''}`,
  });
  res.json({ product });
});

/**
 * Hard delete only when the product has no orders.
 * Products with sales must be archived to keep reports & commissions correct.
 */
router.delete('/:id', async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { orders: true } } },
  });
  if (!product) throw notFound('Product not found');
  if (product._count.orders > 0) {
    throw new HttpError(409, 'This product has orders, so it can only be archived (keeps your sales history safe).');
  }
  await prisma.product.delete({ where: { id: product.id } });
  await logActivity({
    actorId: req.user.id,
    entity: 'PRODUCT',
    entityId: product.id,
    action: 'DELETED',
    message: `Deleted product "${product.title}"`,
  });
  res.json({ ok: true });
});

export default router;
