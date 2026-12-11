import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { HttpError, notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';

const router = Router();

// Built-in categories (stored as keys); keep labels in sync with client/src/lib/format.js
const CATEGORY_LABELS = {
  CLAUDE_SKILL: 'Claude Skills',
  PREMIERE_PACK: 'Premiere Pro Packs',
  AFTER_EFFECTS_PACK: 'After Effects Packs',
  LIGHTROOM_LUT: 'Lightroom LUTs',
  OTHER: 'Other',
};
export const CATEGORIES = Object.keys(CATEGORY_LABELS);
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

/**
 * Categories are just the values products use: built-in keys (CLAUDE_SKILL) or custom names.
 * A category exists while at least one product (any status) uses it.
 */
async function usedCategories() {
  const rows = await prisma.product.groupBy({ by: ['category'], _count: true });
  return rows.map((r) => ({ value: r.category, count: r._count }));
}

const labelOf = (c) => CATEGORY_LABELS[c] || c;

/** Turns a typed name into the stored value, reusing a built-in or existing category whose name matches (any case). */
function resolveCategory(name, used) {
  const clean = String(name).trim().replace(/\s+/g, ' ');
  const lower = clean.toLowerCase();
  const known = [...CATEGORIES, ...used.map((u) => u.value)];
  return known.find((c) => c.toLowerCase() === lower || labelOf(c).toLowerCase() === lower) || clean;
}

const categoryName = z.string().trim().min(1, 'category name is required').max(60);

/** Categories in use with product counts: built-ins first, then custom A to Z. Built-ins are offered until any product exists. */
router.get('/categories', async (_req, res) => {
  const used = await usedCategories();
  const list = used.length ? used : CATEGORIES.map((value) => ({ value, count: 0 }));
  const rank = (c) => (CATEGORIES.includes(c.value) ? CATEGORIES.indexOf(c.value) : CATEGORIES.length);
  list.sort((a, b) => rank(a) - rank(b) || labelOf(a.value).localeCompare(labelOf(b.value)));
  res.json({ categories: list.map((c) => ({ ...c, label: labelOf(c.value), builtIn: CATEGORIES.includes(c.value) })) });
});

/** Rename a category for every product in it. Renaming to an existing category's name merges the two. */
router.patch('/categories', async (req, res) => {
  const { from, to } = parse(z.object({ from: z.string().min(1), to: categoryName }), req.body);
  const used = await usedCategories();
  if (!used.some((u) => u.value === from)) throw notFound('Category not found');
  // Ignore `from` itself when matching, so "luts" → "LUTs" is a rename, not a no-op merge
  const target = resolveCategory(to, used.filter((u) => u.value !== from));
  const merged = used.some((u) => u.value === target && u.value !== from);
  const { count } = await prisma.product.updateMany({ where: { category: from }, data: { category: target } });
  await logActivity({
    actorId: req.user.id,
    entity: 'PRODUCT',
    action: 'UPDATED',
    message: `${merged ? 'Merged' : 'Renamed'} category "${labelOf(from)}" ${merged ? 'into' : 'to'} "${labelOf(target)}" (${count} product${count === 1 ? '' : 's'})`,
  });
  res.json({ ok: true, category: target, count });
});

/** Delete a category: its products move to another category (default "Other"). */
router.delete('/categories', async (req, res) => {
  const { name, moveTo } = parse(z.object({ name: z.string().min(1), moveTo: categoryName.default('OTHER') }), req.query);
  const used = await usedCategories();
  if (!used.some((u) => u.value === name)) throw notFound('Category not found');
  const target = resolveCategory(moveTo, used.filter((u) => u.value !== name));
  if (target === name) throw new HttpError(400, 'Pick a different category to move the products to');
  const { count } = await prisma.product.updateMany({ where: { category: name }, data: { category: target } });
  await logActivity({
    actorId: req.user.id,
    entity: 'PRODUCT',
    action: 'DELETED',
    message: `Deleted category "${labelOf(name)}" and moved ${count} product${count === 1 ? '' : 's'} to "${labelOf(target)}"`,
  });
  res.json({ ok: true, count, movedTo: target });
});

function checkOfferPrice(price, couponPrice) {
  if (couponPrice != null && couponPrice >= price) {
    throw new HttpError(400, 'The offer price must be lower than the actual price');
  }
}

router.post('/', async (req, res) => {
  const data = parse(productSchema, req.body);
  checkOfferPrice(data.price, data.couponPrice);
  data.category = resolveCategory(data.category, await usedCategories());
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
  if (data.category) data.category = resolveCategory(data.category, await usedCategories());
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
