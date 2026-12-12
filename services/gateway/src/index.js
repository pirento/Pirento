// Gateway: the only public entry point. It rate-limits, blocks internal
// routes, forwards /api/<service>/… to that service, and in production also
// serves the built website.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import rateLimit, {ipKeyGenerator} from 'express-rate-limit';
import {RedisStore} from 'rate-limit-redis';
import {createProxyMiddleware} from 'http-proxy-middleware';
import {
  ACCESS,
  audit,
  callService,
  createApp,
  isId,
  finish,
  redis,
  requireAuth,
  requireRole,
  start,
} from '@pirento/shared/server';
import {LAUNCH_CHECKS} from '@pirento/shared';
import {CSP, SERVICES, config} from './config.js';

// No body parsing: the proxy must pass request bodies through byte for byte.
const app = createApp('gateway', {json: false, csp: CSP});
// How many proxies sit in front (Caddy: 1; CloudFront then the AWS load balancer: 2), so rate limits see the
// real client IP and not a proxy's.
app.set('trust proxy', config.trustProxy);

// Behind the load balancer many gateways run at once: with REDIS_URL they count each IP together in Redis,
// otherwise each counts alone (fine for one server). If Redis is down the limit lets requests through rather
// than taking the site down.
const r = redis();
const limit = (name, windowMs, max, extra = {}) =>
  rateLimit({
    windowMs,
    limit: max,
    passOnStoreError: true,
    ...(r && {store: new RedisStore({prefix: `rl:${name}:`, sendCommand: (...args) => r.sendCommand(args)})}),
    ...extra,
  });

// A Bharat ID for Business call is counted per API key, not per IP: one business's servers share an IP pool, and
// many businesses may share a cloud provider's. Only a hash of the key reaches the counter store.
const apiKeyOf = (req) => /^Bearer (bid_(?:test|live)_\S+)$/.exec(req.get('authorization') ?? '')?.[1];
app.use(
  '/api/identity/v1',
  limit('bizkey', 60_000, config.apiKeyRequestsPerMinute, {
    keyGenerator: (req) =>
      crypto
        .createHash('sha256')
        .update(apiKeyOf(req) ?? `ip:${ipKeyGenerator(req.ip)}`)
        .digest('hex'),
  }),
);
app.use('/api', limit('api', 60_000, config.rateLimitPerMinute, {skip: (req) => Boolean(apiKeyOf(req))}));
app.use('/api/auth/otp', limit('otp', 15 * 60_000, config.otpRequestsPer15Min));
// The contact form needs no account, so it gets its own, tighter limit.
app.use('/api/support/enquiries', limit('enquiry', 15 * 60_000, config.enquiriesPer15Min));
app.use('/api/support/grievances', limit('grievance', 15 * 60_000, config.enquiriesPer15Min));
app.use('/api/identity/business/requests', limit('bizreq', 15 * 60_000, config.enquiriesPer15Min));
app.use('/api/capital/business/requests', limit('capreq', 15 * 60_000, config.enquiriesPer15Min));
// The Bharat ID check page sends codes and takes PINs, so it gets the sign-in limit too.
app.use('/api/identity/authorize', limit('authorize', 15 * 60_000, config.otpRequestsPer15Min));

// Service-to-service routes (/api/<svc>/internal/…) are never reachable from outside.
const INTERNAL = /^\/api\/[^/]+\/internal(\/|$)/i;
const decodedPath = (req) => {
  try {
    return decodeURIComponent(req.path);
  } catch {
    return null; // a broken %-escape: refused below rather than thrown as a 500
  }
};
app.use((req, res, next) => {
  const path = decodedPath(req);
  if (path === null) return res.status(400).json({error: {code: 'BAD_PATH', message: 'This address is not valid'}});
  return INTERNAL.test(path) ? res.status(404).json({error: {code: 'NOT_FOUND', message: 'Route not found'}}) : next();
});

// Admin → System: each service's health and how its timed jobs last went, asked of whichever copy answers.
// shortcut: one copy per service is asked, so another copy's failing job may not show; read the logs for all.
app.get('/api/system', requireAuth, requireRole(...ACCESS.system), async (_req, res) => {
  const services = await Promise.all(
    SERVICES.map(async ({name, url}) => {
      const start = Date.now();
      const health = await fetch(`${url}/health`, {signal: AbortSignal.timeout(3000)}).catch(() => null);
      const jobs = await callService(url, '/internal/jobs', {}, {timeoutMs: 3000}).catch(() => null);
      return {name, ok: Boolean(health?.ok), ms: Date.now() - start, jobs};
    }),
  );
  res.json({data: {at: new Date().toISOString(), services}});
});

// Admin → System → Launch: each service's launch settings, set or not (never the values).
app.get('/api/launch', requireAuth, requireRole(...ACCESS.system), async (_req, res) => {
  const names = [...new Set(LAUNCH_CHECKS.map((c) => c.service).filter(Boolean))];
  const env = Object.fromEntries(
    await Promise.all(
      names.map(async (name) => {
        const url = SERVICES.find((s) => s.name === name)?.url;
        return [name, url ? await callService(url, '/internal/env', {}, {timeoutMs: 3000}).catch(() => null) : null];
      }),
    ),
  );
  res.json({data: {env}});
});

// Admin → System → Webhooks: send a kept webhook to its service again, byte for byte with its signature, so the
// service's own checks and idempotent refs decide what happens. The new call is kept too, marked as the replay.
app.post('/api/system/webhooks/:id/replay', requireAuth, requireRole(...ACCESS.system), async (req, res) => {
  const auth = SERVICES.find((s) => s.name === 'auth').url;
  const row = isId(req.params.id) && (await callService(auth, '/internal/webhooks/one', {id: req.params.id}));
  const url = row && SERVICES.find((s) => s.name === row.service)?.url;
  if (!url || row.cut)
    return res.status(404).json({error: {code: 'NOT_FOUND', message: 'This webhook cannot be sent again'}});
  const sent = await fetch(url + row.path, {
    method: 'POST',
    headers: {...row.headers, 'x-webhook-replay': String(row._id)},
    body: row.body,
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  await audit(req, 'webhook.replay', row._id, `${row.service}${row.path} → ${sent?.status ?? 'no answer'}`);
  res.json({data: {status: sent?.status ?? null}});
});

// The public status page: each service up or down, nothing else; kept 30 seconds so a busy page asks rarely.
let status = {at: 0, data: null};
app.get('/api/status', async (_req, res) => {
  if (Date.now() - status.at > 30_000) {
    const services = await Promise.all(
      SERVICES.map(async ({name, url}) => ({
        name,
        ok: Boolean((await fetch(`${url}/health`, {signal: AbortSignal.timeout(3000)}).catch(() => null))?.ok),
      })),
    );
    status = {at: Date.now(), data: {at: new Date().toISOString(), services}};
  }
  res.set('cache-control', 'public, max-age=30').json({data: status.data});
});

for (const {name, url} of SERVICES) {
  app.use(`/api/${name}`, createProxyMiddleware({target: url, changeOrigin: true}));
}

const web = path.resolve(config.webDist);
if (fs.existsSync(web)) {
  // Built files have a content hash in their name, so they can be cached for a year; index.html must not be,
  // or a deploy would leave people on old code.
  app.use(
    '/assets',
    express.static(path.join(web, 'assets'), {index: false, immutable: true, maxAge: '365d', fallthrough: false}),
  );
  app.use(express.static(web, {index: false, maxAge: '1h'}));
  // Any other path is a page of the single-page app.
  app.get(/^\/(?!api\/).*/, (_req, res) => res.set('cache-control', 'no-cache').sendFile(path.join(web, 'index.html')));
}

start(finish(app), {name: 'gateway', port: config.port});
