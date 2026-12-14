// Meta Pixel / Conversions API settings.
import { Router } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { capiConfigured, getMetaSettings, saveMetaSettings } from '../../services/meta.service.js';

const router = Router();

const view = (s) => ({ ...s, capiConfigured: capiConfigured() });

router.get('/meta', async (_req, res) => {
  res.json(view(await getMetaSettings()));
});

router.put('/meta', async (req, res) => {
  const data = parse(
    z.object({
      pixelId: z.string().trim().regex(/^\d{0,20}$/, 'must be the number from Meta Events Manager').default(''),
      testEventCode: z.string().trim().max(40).regex(/^[A-Za-z0-9]*$/, 'can only use letters and numbers').default(''),
    }),
    req.body,
  );
  const saved = await saveMetaSettings(data);
  await logActivity({
    actorId: req.user.id,
    entity: 'SETTINGS',
    action: 'UPDATED',
    message: saved.pixelId ? `Meta Pixel set to ${saved.pixelId}${saved.testEventCode ? ' (test events on)' : ''}` : 'Meta Pixel removed',
  });
  res.json(view(saved));
});

export default router;
