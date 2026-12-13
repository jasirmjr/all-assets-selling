// Countdown offer banners for the store. Display only: prices are not affected.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { announcementState, ensureAnnouncementTable } from '../../services/announcement.service.js';

const router = Router();
router.use((_req, _res, next) => ensureAnnouncementTable().then(() => next(), next));

const schema = z
  .object({
    title: z.string().trim().min(1, 'is required').max(120),
    message: z.string().trim().max(300).optional().nullable(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    active: z.boolean().default(true),
  })
  .refine((d) => d.endsAt > d.startsAt, { message: 'End time must be after the start time' });

router.get('/', async (_req, res) => {
  const rows = await prisma.announcement.findMany({ orderBy: { startsAt: 'desc' } });
  const now = new Date();
  res.json({ announcements: rows.map((a) => ({ ...a, state: announcementState(a, now) })) });
});

router.post('/', async (req, res) => {
  const data = parse(schema, req.body);
  const a = await prisma.announcement.create({ data: { ...data, message: data.message || null } });
  await logActivity({ actorId: req.user.id, entity: 'ANNOUNCEMENT', entityId: a.id, action: 'CREATED', message: `Offer banner "${a.title}" created` });
  res.status(201).json({ announcement: a });
});

router.put('/:id', async (req, res) => {
  const data = parse(schema, req.body);
  const found = await prisma.announcement.findUnique({ where: { id: req.params.id } });
  if (!found) throw notFound('Offer not found');
  const a = await prisma.announcement.update({ where: { id: found.id }, data: { ...data, message: data.message || null } });
  await logActivity({ actorId: req.user.id, entity: 'ANNOUNCEMENT', entityId: a.id, action: 'UPDATED', message: `Offer banner "${a.title}" updated` });
  res.json({ announcement: a });
});

router.delete('/:id', async (req, res) => {
  const found = await prisma.announcement.findUnique({ where: { id: req.params.id } });
  if (!found) throw notFound('Offer not found');
  await prisma.announcement.delete({ where: { id: found.id } });
  await logActivity({ actorId: req.user.id, entity: 'ANNOUNCEMENT', entityId: found.id, action: 'DELETED', message: `Offer banner "${found.title}" deleted` });
  res.json({ ok: true });
});

export default router;
