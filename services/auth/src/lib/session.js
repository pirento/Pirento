// Sign-in sessions: short access tokens, and refresh tokens kept in an httpOnly cookie.
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {deviceName} from '@pirento/shared';
import {ApiError, STAFF, jwtSecret} from '@pirento/shared/server';
import {User} from '../models/User.js';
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
 * refresh token in an httpOnly cookie the page itself cannot read. `carry` is the refresh token being replaced, so a
 * refresh stays the same session; without it this is a new sign-in, kept in the person's history.
 */
export async function issueSession(res, user, carry = null) {
  if (user.suspended) throw new ApiError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
  const refresh = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const device = carry?.device ?? deviceName(res.req?.headers['user-agent']);
  const startedAt = carry?.startedAt ?? now;
  // A staff session ends a fixed time after its sign-in, however often it refreshes; a customer's runs 30 days.
  const expiresAt = STAFF.includes(user.role)
    ? new Date(startedAt.getTime() + config.staffSessionHours * 3_600_000)
    : new Date(Date.now() + config.refreshDays * 86_400_000);
  if (expiresAt <= now) throw new ApiError(401, 'SESSION_OVER', 'Your session has ended. Sign in again.');
  await RefreshToken.create({
    userId: String(user._id),
    hash: sha256(refresh),
    expiresAt,
    sid: carry?.sid ?? crypto.randomUUID(),
    device,
    startedAt,
    lastAt: now,
  });
  if (!carry) await User.updateOne({_id: user._id}, {$push: {signIns: {$each: [{at: now, device}], $slice: -20}}});
  setRefreshCookie(res, refresh, Math.ceil((expiresAt - now) / 1000));

  const claims = {sub: String(user._id), email: user.email, role: user.role};
  if (user.role === 'staff' && user.products?.length) claims.products = user.products;
  const token = jwt.sign(claims, jwtSecret(), {expiresIn: config.accessTokenLife});
  noteSignIn(user, res.req?.headers['user-agent']).catch((err) => console.error('sign-in note', err.message));
  res.json({data: {token, user}});
}

/** Ends every session of a user (role change, account lock). */
export const endAllSessions = (userId) => RefreshToken.deleteMany({userId: String(userId)});
