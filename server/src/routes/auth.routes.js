import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, parse } from '../lib/http.js';
import { setAuthCookie, clearAuthCookie, requireAuth } from '../middleware/auth.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    influencer: user.influencer
      ? { id: user.influencer.id, code: user.influencer.code, status: user.influencer.status }
      : null,
  };
}

router.post('/login', limiter, async (req, res) => {
  const { email, password } = parse(
    z.object({ email: z.string().email(), password: z.string().min(1) }),
    req.body,
  );
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { influencer: true },
  });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Wrong email or password');
  }
  setAuthCookie(res, user);
  res.json({ user: publicUser(user) });
});

// Influencer accounts are created only by the admin (see routes/admin/influencers.routes.js).

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = parse(
    z.object({ currentPassword: z.string(), newPassword: z.string().min(8, 'must be at least 8 characters') }),
    req.body,
  );
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) {
    throw new HttpError(400, 'Current password is wrong');
  }
  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });
  res.json({ ok: true });
});

export default router;
