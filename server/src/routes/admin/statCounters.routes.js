// Number cards above the store footer: add, edit, reorder, hide, delete.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { notFound, parse } from '../../lib/http.js';
import { logActivity } from '../../services/activity.service.js';
import { ensureStatCounterTable } from '../../services/statCounter.service.js';

const router = Router();
router.use((_req, _res, next) => ensureStatCounterTable().then(() => next(), next));

const text = (max) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);
const schema = z.object({
  value: z.number().int().min(0, 'must be 0 or more').max(1_000_000_000),
  prefix: text(5),
  suffix: text(5),
  label: z.string().trim().min(1, 'is required').max(60),
  active: z.boolean().default(true),
});
const order = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];
const show = (c) => `${c.prefix || ''}${c.value}${c.suffix || ''} ${c.label}`;

router.get('/', async (_req, res) => {
  res.json({ counters: await prisma.statCounter.findMany({ orderBy: order }) });
});

router.post('/', async (req, res) => {
  const data = parse(schema, req.body);
  const last = await prisma.statCounter.findFirst({ orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
  const c = await prisma.statCounter.create({ data: { ...data, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  await logActivity({ actorId: req.user.id, entity: 'STAT_CARD', entityId: c.id, action: 'CREATED', message: `Number card "${show(c)}" added` });
  res.status(201).json({ counter: c });
});

router.put('/:id', async (req, res) => {
  const data = parse(schema, req.body);
  const found = await prisma.statCounter.findUnique({ where: { id: req.params.id } });
  if (!found) throw notFound('Card not found');
  const c = await prisma.statCounter.update({ where: { id: found.id }, data });
  await logActivity({ actorId: req.user.id, entity: 'STAT_CARD', entityId: c.id, action: 'UPDATED', message: `Number card "${show(found)}" changed to "${show(c)}"` });
  res.json({ counter: c });
});

/** Move a card one place left (-1) or right (+1). */
router.post('/:id/move', async (req, res) => {
  const { dir } = parse(z.object({ dir: z.union([z.literal(-1), z.literal(1)]) }), req.body);
  const all = await prisma.statCounter.findMany({ orderBy: order, select: { id: true } });
  const i = all.findIndex((c) => c.id === req.params.id);
  if (i < 0) throw notFound('Card not found');
  const j = i + dir;
  if (j >= 0 && j < all.length) {
    [all[i], all[j]] = [all[j], all[i]];
    await prisma.$transaction(all.map((c, k) => prisma.statCounter.update({ where: { id: c.id }, data: { sortOrder: k } })));
  }
  res.json({ ok: true });
});

router.delete('/:id', async (req, res) => {
  const found = await prisma.statCounter.findUnique({ where: { id: req.params.id } });
  if (!found) throw notFound('Card not found');
  await prisma.statCounter.delete({ where: { id: found.id } });
  await logActivity({ actorId: req.user.id, entity: 'STAT_CARD', entityId: found.id, action: 'DELETED', message: `Number card "${show(found)}" deleted` });
  res.json({ ok: true });
});

export default router;
