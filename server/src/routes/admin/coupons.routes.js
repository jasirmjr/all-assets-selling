// Every influencer x pack assignment in one place: codes, prices, commission, validity, usage and sales.
import { Router } from 'express';
import { listPromotions } from '../../services/promotion.service.js';

const router = Router();

router.get('/', async (_req, res) => {
  const promotions = await listPromotions();
  const withCode = promotions.filter((p) => p.couponCode);
  const states = {};
  for (const p of promotions) states[p.state] = (states[p.state] || 0) + 1;
  res.json({
    promotions,
    summary: {
      assignments: promotions.length,
      codes: new Set(withCode.map((p) => p.couponCode)).size,
      activeCodes: new Set(withCode.filter((p) => p.state === 'ACTIVE').map((p) => p.couponCode)).size,
      couponSales: promotions.reduce((a, p) => a + p.stats.couponSales, 0),
      linkSales: promotions.reduce((a, p) => a + p.stats.linkSales, 0),
      revenue: promotions.reduce((a, p) => a + p.stats.revenue, 0),
      discount: promotions.reduce((a, p) => a + p.stats.discount, 0),
      commission: promotions.reduce((a, p) => a + p.stats.commission, 0),
      states,
    },
  });
});

export default router;
