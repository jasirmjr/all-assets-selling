import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, parse } from '../lib/http.js';
import { setAuthCookie, clearAuthCookie, requireAuth } from '../middleware/auth.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true });
// Compared against when the email doesn't exist, so the response time doesn't reveal which emails have accounts
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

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
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Wrong email or password');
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

router.post('/change-password', limiter, requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = parse(
    z.object({ currentPassword: z.string(), newPassword: z.string().min(8, 'must be at least 8 characters') }),
    req.body,
  );
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) {
    throw new HttpError(400, 'Current password is wrong');
  }
  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });
  // Every other session (other devices) is now logged out; keep this one signed in
  setAuthCookie(res, updated);
  res.json({ ok: true });
});

router.post('/change-email', limiter, requireAuth, async (req, res) => {
  const { currentPassword, newEmail } = parse(
    z.object({ currentPassword: z.string(), newEmail: z.string().trim().email('enter a valid email') }),
    req.body,
  );
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) {
    throw new HttpError(400, 'Current password is wrong');
  }
  const email = newEmail.toLowerCase();
  if (email !== req.user.email) {
    const taken = await prisma.user.findUnique({ where: { email } });
    if (taken) throw new HttpError(409, 'Another account already uses that email');
  }
  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: { email },
    include: { influencer: true },
  });
  setAuthCookie(res, updated);
  res.json({ user: publicUser(updated) });
});

export default router;
