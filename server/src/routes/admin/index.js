import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth.js';
import products from './products.routes.js';
import influencers from './influencers.routes.js';
import orders from './orders.routes.js';
import payouts from './payouts.routes.js';
import reports from './reports.routes.js';
import upload from './upload.routes.js';
import r2Upload from './r2-upload.routes.js';
import coupons from './coupons.routes.js';
import announcements from './announcements.routes.js';
import statCounters from './statCounters.routes.js';
import adOffers from './adOffers.routes.js';
import tracking from './tracking.routes.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.use('/products', products);
router.use('/influencers', influencers);
router.use('/orders', orders);
router.use('/payouts', payouts);
router.use('/reports', reports);
router.use('/upload/r2', r2Upload);
router.use('/upload', upload);
router.use('/coupons', coupons);
router.use('/announcements', announcements);
router.use('/stat-cards', statCounters);
router.use('/ad-offers', adOffers);
router.use('/tracking', tracking);

export default router;
