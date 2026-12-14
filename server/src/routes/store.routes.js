// Public storefront API: products, link tracking, coupon check.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, notFound, parse } from '../lib/http.js';
import { quote } from '../services/pricing.service.js';
import { currentAnnouncement } from '../services/announcement.service.js';
import { publicStatCounters } from '../services/statCounter.service.js';
import { findActiveAdOffer, recordAdClick } from '../services/adOffer.service.js';
import { getMetaSettings } from '../services/meta.service.js';

const router = Router();

// Fields safe to show the public (never downloadUrl)
export const publicProductSelect = {
  id: true,
  title: true,
  slug: true,
  category: true,
  shortDesc: true,
  description: true,
  price: true,
  compareAtPrice: true,
  couponPrice: true,
  previewVideo: true,
  thumbnail: true,
};

router.get('/products', async (req, res) => {
  const where = { status: 'ACTIVE' };
  if (req.query.category) where.category = String(req.query.category);
  const products = await prisma.product.findMany({
    where,
    select: publicProductSelect,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  res.json({ products });
});

router.get('/products/:slug', async (req, res) => {
  const product = await prisma.product.findFirst({
    where: { slug: req.params.slug, status: 'ACTIVE' },
    select: publicProductSelect,
  });
  if (!product) throw notFound('Product not found');
  res.json({ product });
});

/** Countdown offer banner for the top of the store (display only, prices are not affected). */
router.get('/announcement', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await currentAnnouncement());
});

/** Number cards shown above the store footer. */
router.get('/stat-cards', async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ counters: await publicStatCounters() });
});

/** Is this ad link (/?offer=CODE) switched on? The store then shows each pack's offer price. */
router.get('/ad-offer/:code', rateLimit({ windowMs: 60 * 1000, limit: 60 }), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const ad = await findActiveAdOffer(String(req.params.code).slice(0, 40));
  res.json(ad ? { valid: true, code: ad.code } : { valid: false });
});

/** Someone opened an ad link (/?offer=CODE): count the click. Same answer as GET /ad-offer/:code. */
router.post('/ad-offer/:code/click', rateLimit({ windowMs: 60 * 1000, limit: 30 }), async (req, res) => {
  const ad = await recordAdClick(String(req.params.code).slice(0, 40));
  res.json(ad ? { valid: true, code: ad.code } : { valid: false });
});

/** Public tracking settings: the Meta Pixel ID (not secret: it is in every page that uses the Pixel). */
router.get('/site-config', async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  const { pixelId } = await getMetaSettings().catch(() => ({ pixelId: '' }));
  res.json({ metaPixelId: pixelId || null });
});

/** Records a visit from an influencer link. Called once when ?ref=CODE is seen. */
router.post(
  '/track/click',
  rateLimit({ windowMs: 60 * 1000, limit: 60 }),
  async (req, res) => {
    const data = parse(
      z.object({
        ref: z.string().min(1).max(40),
        visitorId: z.string().min(8).max(64),
        productSlug: z.string().max(200).optional(),
        landingPath: z.string().max(500).optional(),
        referrer: z.string().max(500).optional(),
      }),
      req.body,
    );
    const influencer = await prisma.influencer.findUnique({ where: { code: data.ref.toUpperCase() } });
    if (!influencer || influencer.status !== 'ACTIVE') return res.json({ tracked: false });

    const product = data.productSlug
      ? await prisma.product.findUnique({ where: { slug: data.productSlug }, select: { id: true } })
      : null;

    // Ignore repeat hits from the same visitor on the same link within 30 minutes
    const recent = await prisma.click.findFirst({
      where: {
        influencerId: influencer.id,
        visitorId: data.visitorId,
        productId: product?.id ?? null,
        createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
      },
      select: { id: true },
    });
    if (!recent) {
      await prisma.click.create({
        data: {
          influencerId: influencer.id,
          productId: product?.id,
          visitorId: data.visitorId,
          landingPath: data.landingPath,
          referrer: data.referrer || null,
          userAgent: req.get('user-agent')?.slice(0, 300),
        },
      });
    }
    res.json({ tracked: true, code: influencer.code });
  },
);

/** Live price preview for the checkout form. */
router.post('/coupon/check', rateLimit({ windowMs: 60 * 1000, limit: 30 }), async (req, res) => {
  const { code, productId } = parse(
    z.object({ code: z.string().min(1).max(40), productId: z.string() }),
    req.body,
  );
  const product = await prisma.product.findFirst({ where: { id: productId, status: 'ACTIVE' } });
  if (!product) throw notFound('Product not found');
  let q;
  try {
    q = await quote({ product, couponCode: code });
  } catch (e) {
    if (e instanceof HttpError) return res.json({ valid: false, error: e.message });
    throw e;
  }
  res.json({
    valid: true,
    code: q.couponCode,
    listPrice: q.listPrice,
    discountAmount: q.discountAmount,
    amount: q.amount,
  });
});

export default router;
