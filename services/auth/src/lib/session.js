// Sign-in sessions: short access tokens, and refresh tokens kept in an httpOnly cookie.
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {ApiError, jwtSecret} from '@pirento/shared/server';
import {config} from '../config.js';
import {RefreshToken} from '../models/RefreshToken.js';
import {noteSignIn} from './accountNotices.js';

export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/** The refresh token from the request's cookie header, if any. */
export const readRefreshCookie = (req) =>
  (req.headers.cookie ?? '')
    .split(';')
    .map((c) => c.trim().split('='))
    .find(([k]) => k === config.refreshCookie)?.[1];

// Scoped to /api/auth so the cookie is never sent to any other service.
export function setRefreshCookie(res, value, maxAgeSec) {
  const secure = config.isProduction ? '; Secure' : '';
  res.setHeader(
    'set-cookie',
    `${config.refreshCookie}=${value}; Path=/api/auth; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secure}`,
  );
}

/**
 * Signs a user in: a 15-minute access token in the body, and a fresh 30-day
 * refresh token in an httpOnly cookie the page itself cannot read.
 */
export async function issueSession(res, user) {
  if (user.suspended) throw new ApiError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
  const refresh = crypto.randomBytes(32).toString('base64url');
  await RefreshToken.create({
    userId: String(user._id),
    hash: sha256(refresh),
    expiresAt: new Date(Date.now() + config.refreshDays * 86_400_000),
  });
  setRefreshCookie(res, refresh, config.refreshDays * 86_400);

  const claims = {sub: String(user._id), email: user.email, role: user.role};
  if (user.role === 'staff' && user.products?.length) claims.products = user.products;
  const token = jwt.sign(claims, jwtSecret(), {expiresIn: config.accessTokenLife});
  noteSignIn(user, res.req?.headers['user-agent']).catch((err) => console.error('sign-in note', err.message));
  res.json({data: {token, user}});
}

/** Ends every session of a user (role change, account lock). */
export const endAllSessions = (userId) => RefreshToken.deleteMany({userId: String(userId)});
