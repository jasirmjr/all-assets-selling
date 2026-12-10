import crypto from 'node:crypto';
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

/**
 * Short fingerprint of the user's current password hash, stored in the session token.
 * Changing or resetting a password changes it, which logs out every existing session.
 */
const passwordVersion = (user) =>
  crypto.createHmac('sha256', env.jwtSecret).update(user.passwordHash).digest('base64url').slice(0, 16);

export function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: user.id, type: 'session', pv: passwordVersion(user) }, env.jwtSecret, {
    expiresIn: '7d',
    algorithm: 'HS256',
  });
  res.cookie(AUTH_COOKIE, token, cookieOpts(7 * 24 * 60 * 60 * 1000));
}

export function clearAuthCookie(res) {
  const { maxAge, ...opts } = cookieOpts(0);
  res.clearCookie(AUTH_COOKIE, opts);
}

/** Persistent httpOnly cookie remembering a verified buyer email across tabs/visits. */
export function setBuyerCookie(res, email) {
  if (!email) return;
  const token = jwt.sign({ sub: email.toLowerCase(), type: 'buyer' }, env.jwtSecret, { expiresIn: '90d' });
  res.cookie(BUYER_COOKIE, token, cookieOpts(90 * 24 * 60 * 60 * 1000));
}

export function clearBuyerCookie(res) {
  const { maxAge, ...opts } = cookieOpts(0);
  res.clearCookie(BUYER_COOKIE, opts);
}

export function getBuyerEmailFromCookie(req) {
  const token = req.cookies?.[BUYER_COOKIE];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    return payload?.type === 'buyer' && typeof payload?.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

/** One-click link that unlocks all of an email's purchases on another browser. Default 1 hour; receipts use longer. */
export function createRestoreToken(email, expiresIn = '1h') {
  return jwt.sign({ sub: email.toLowerCase(), type: 'restore' }, env.jwtSecret, { expiresIn, algorithm: 'HS256' });
}

export function verifyRestoreToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    if (payload?.type === 'restore' && typeof payload?.sub === 'string') return payload.sub;
  } catch {
    // fall through
  }
  throw new HttpError(400, 'This restore link is invalid or expired. Please request a new one.');
}

/**
 * Returns the logged-in user (with influencer profile) for a request, or null.
 * Only accepts session tokens (not buyer/restore tokens), and only while the password is unchanged.
 * The role always comes from the database, never from the token.
 */
export async function getSessionUser(req) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  if (payload?.type !== 'session' || typeof payload.sub !== 'string') return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { influencer: true },
  });
  if (!user || payload.pv !== passwordVersion(user)) return null;
  return user;
}

/** Loads req.user (with influencer profile) or responds 401. */
export async function requireAuth(req, _res, next) {
  const user = await getSessionUser(req);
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
