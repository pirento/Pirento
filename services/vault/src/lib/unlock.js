// Bharat ID confirmation for the vault: the owner types their Bharat ID PIN once and gets an unlock that lasts ten
// minutes, sent back in the x-vault-unlock header. Every opening, change and permission needs it. The unlock is an
// HMAC-signed note of who, until when, when the PIN was typed and the owner's unlock epoch ("lock everywhere" raises
// it, so every earlier unlock stops). Showing a password, downloading a document and changing who gets what also
// need the PIN typed in the last two minutes (requireFresh), so a vault left open is not enough for those.
import crypto from 'node:crypto';
import {ApiError, callService, isProduction, jwtSecret} from '@pirento/shared/server';
import {config} from '../config.js';
import {VaultUsage} from '../models/VaultUsage.js';

const TEN_MIN = 10 * 60_000;
// Off production the step-up window is the unlock's own ten minutes, so test runs keep one unlock throughout.
const FRESH = isProduction() ? 2 * 60_000 : TEN_MIN;
const epochOf = async (userId) => (await VaultUsage.findOne({userId}, {epoch: 1}).lean())?.epoch ?? 0;
const sign = (body) => crypto.createHmac('sha256', `${jwtSecret()}:vault-unlock`).update(body).digest('base64url');

/** Checks the PIN with the identity service (its lockout applies) and returns an unlock for `userId`. */
export async function unlockWith(userId, pin) {
  await callService(config.identityUrl, '/internal/pin-verify', {userId, pin});
  const now = Date.now();
  const note = {sub: userId, until: now + TEN_MIN, at: now, e: await epochOf(userId)};
  const body = Buffer.from(JSON.stringify(note)).toString('base64url');
  return {unlock: `${body}.${sign(body)}`, until: new Date(Date.now() + TEN_MIN)};
}

/** The unlock's note when `token` is a live unlock for `userId`, else null. */
export function unlocked(userId, token) {
  const [body, mac] = String(token ?? '').split('.');
  if (!body || !mac) return null;
  const want = Buffer.from(sign(body));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  try {
    const note = JSON.parse(Buffer.from(body, 'base64url').toString());
    return note.sub === userId && note.until > Date.now() ? note : null;
  } catch {
    return null;
  }
}

const locked = () => new ApiError(403, 'VAULT_LOCKED', 'Confirm with your Bharat ID PIN first');

/** Route guard: the request must carry the owner's live unlock, made after their last "lock everywhere". */
export async function requireUnlock(req, _res, next) {
  const note = unlocked(req.user.sub, req.headers['x-vault-unlock']);
  if (!note || (note.e ?? 0) !== (await epochOf(req.user.sub))) return next(locked());
  req.unlockAt = note.at ?? 0;
  next();
}

/** The same, with the PIN typed in the last two minutes. */
export const requireFresh = [
  requireUnlock,
  (req, _res, next) =>
    next(
      req.unlockAt > Date.now() - FRESH
        ? undefined
        : new ApiError(403, 'VAULT_STEP_UP', 'Type your Bharat ID PIN again for this'),
    ),
];

/** "Lock everywhere": every unlock made so far stops working. */
export const lockEverywhere = (userId) =>
  VaultUsage.updateOne({userId}, {$inc: {epoch: 1}, $setOnInsert: {used: 0}}, {upsert: true});
