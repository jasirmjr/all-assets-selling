import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';

export const AUTH_COOKIE = 'token';

export function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: '7d' });
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE);
}

/** Loads req.user (with influencer profile) or responds 401. */
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw new HttpError(401, 'Please log in');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Session expired, please log in again');
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { influencer: true },
  });
  if (!user) throw new HttpError(401, 'Please log in');
  req.user = user;
  next();
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'ADMIN') throw new HttpError(403, 'Admins only');
  next();
}

export function requireInfluencer(req, _res, next) {
  const inf = req.user?.influencer;
  if (req.user?.role !== 'INFLUENCER' || !inf) throw new HttpError(403, 'Influencers only');
  if (inf.status === 'SUSPENDED') throw new HttpError(403, 'Your account is suspended');
  req.influencer = inf;
  next();
}
