// Every provider webhook a service answers is copied to auth's inbox (admin → System → Webhooks), so the team sees
// what came, what the service answered, and can send a lost one again. Never slows or fails the webhook itself.
import {env} from './env.js';
import {callService} from './internal.js';

const MAX_BODY = 64 * 1024;
// Only the headers a provider signs with: enough to replay the call through the same signature check.
const KEEP = ['content-type', 'x-razorpay-signature', 'x-razorpay-event-id', 'x-digio-checksum', 'x-hub-signature-256'];

export const isWebhook = (req) => req.method === 'POST' && /\/webhook$/.test(req.path);

/** The fields kept for one webhook call (exported for the test). */
export function webhookRow(service, req, status) {
  const body = req.rawBody ? req.rawBody.toString('utf8') : '';
  return {
    service,
    path: req.path,
    status,
    event: String(req.body?.event ?? req.body?.object ?? req.body?.entity ?? '').slice(0, 80),
    body: body.slice(0, MAX_BODY),
    cut: body.length > MAX_BODY,
    headers: Object.fromEntries(KEEP.filter((h) => req.get(h)).map((h) => [h, req.get(h).slice(0, 300)])),
    replay: String(req.get('x-webhook-replay') ?? '').slice(0, 40),
  };
}

export function keepWebhooks(service) {
  return (req, res, next) => {
    if (service !== 'auth' && isWebhook(req))
      res.on('finish', () => {
        callService(
          env('AUTH_URL', 'http://127.0.0.1:4001'),
          '/internal/webhooks',
          webhookRow(service, req, res.statusCode),
        ).catch((err) => console.error('webhook not kept', req.path, err.message));
      });
    next();
  };
}
