import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';

export const AUTH_COOKIE = 'token';
export const BUYER_COOKIE = 'buyer_token';

const cookieOpts = (maxAge) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProd,
  maxAge,
});

export function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: '7d' });
  res.cookie(AUTH_COOKIE, token, cookieOpts(7 * 24 * 60 * 60 * 1000));
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE);
}

/** Persistent httpOnly cookie remembering a verified buyer email across tabs/visits. */
export function setBuyerCookie(res, email) {
  if (!email) return;
  const token = jwt.sign({ sub: email.toLowerCase(), type: 'buyer' }, env.jwtSecret, { expiresIn: '90d' });
  res.cookie(BUYER_COOKIE, token, cookieOpts(90 * 24 * 60 * 60 * 1000));
}

export function clearBuyerCookie(res) {
  res.clearCookie(BUYER_COOKIE);
}

export function getBuyerEmailFromCookie(req) {
  const token = req.cookies?.[BUYER_COOKIE];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    return payload?.type === 'buyer' && typeof payload?.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

export function createRestoreToken(email) {
  return jwt.sign({ sub: email.toLowerCase(), type: 'restore' }, env.jwtSecret, { expiresIn: '1h' });
}

export function verifyRestoreToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload?.type === 'restore' && typeof payload?.sub === 'string') return payload.sub;
  } catch {
    // fall through
  }
  throw new HttpError(400, 'This restore link is invalid or expired. Please request a new one.');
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
