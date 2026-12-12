// Services talk to each other on /internal/* routes, signed with a shared key.
// The gateway refuses those paths from outside, and the key is a second lock.
import crypto from 'node:crypto';
import {env} from './env.js';
import {ApiError} from './errors.js';
import {requestId} from './trace.js';

const internalKey = () => env('INTERNAL_KEY', 'dev-only-internal-key');

/** Constant-time string comparison, for keys and signatures. */
export function safeEqual(a, b) {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function requireInternal(req, _res, next) {
  if (safeEqual(req.headers['x-internal-key'], internalKey())) return next();
  next(new ApiError(403, 'FORBIDDEN', 'Internal route'));
}

/**
 * Records a staff action in the audit trail kept by the auth service.
 * Never fails the request it describes: a lost audit row is logged, not thrown.
 */
export function audit(req, action, target, detail = '') {
  const row = {actorId: req.user.sub, actorEmail: req.user.email, action, target: String(target), detail};
  return callService(env('AUTH_URL', 'http://127.0.0.1:4001'), '/internal/audit', row).catch((err) =>
    console.error('audit lost', action, err.message),
  );
}

/** POST to another service's /internal route. Throws that service's error if it refuses. */
export async function callService(baseUrl, path, body, {timeoutMs = 10_000} = {}) {
  const res = await fetch(baseUrl + path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-internal-key': internalKey(),
      ...(requestId() && {'x-request-id': requestId()}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, json.error?.code ?? 'UPSTREAM', json.error?.message ?? 'Service unavailable');
  }
  return json.data;
}

/**
 * Whether a superadmin stopped this money flow in admin → System (a `KILL_SWITCHES` id). Asked of the catalog
 * service each time (it caches); if it cannot answer the flow goes on, as a paused checkout does.
 */
export async function isStopped(id) {
  const s = await callService(
    env('CATALOG_URL', 'http://127.0.0.1:4003'),
    '/internal/settings',
    {},
    {timeoutMs: 3000},
  ).catch(() => null);
  return Boolean(s?.stopped?.includes(id));
}

/**
 * Lets a request through only when the signed-in person holds an issued (approved) Bharat ID.
 * Pirento One and Pirento Vault open only after one. Use after requireAuth.
 */
export async function requireBharatId(req, _res, next) {
  const {issued} = await callService(env('IDENTITY_URL', 'http://127.0.0.1:4005'), '/internal/issued', {
    userId: req.user.sub,
  });
  if (!issued) {
    throw new ApiError(403, 'NEEDS_BHARAT_ID', 'Get your Bharat ID first. This opens once your ID is issued.');
  }
  next();
}
