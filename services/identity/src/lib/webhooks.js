// Webhooks for Bharat ID for Business: when a holder allows, declines, revokes or lets lapse a consent, or a check
// passes or fails, the business's server is told at its URL. Each body is signed with the business's secret
// (X-BharatID-Signature: sha256=<hex HMAC of the raw body>), so they can trust it. Deliveries are claimed with a
// conditional update (every copy of the service runs the job) and retried with a growing wait.
import crypto from 'node:crypto';
import {jwtSecret, runEvery} from '@pirento/shared/server';
import {Business} from '../models/Business.js';
import {WebhookDelivery} from '../models/WebhookDelivery.js';

export const WEBHOOK_EVENTS = [
  'consent.approved',
  'consent.declined',
  'consent.revoked',
  'consent.expired',
  'auth.passed',
  'auth.failed',
];
const MAX_TRIES = 6;
const MINUTE = 60_000;

/** The business's signing secret: derived, never stored, and changed by raising its version. */
export const webhookSecret = (b) =>
  `whsec_${crypto
    .createHmac('sha256', `${jwtSecret()}:bid-webhook`)
    .update(`${b._id}:${b.webhook?.version ?? 0}`)
    .digest('base64url')}`;

export const signature = (secret, body) => `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;

/** Queues an event for a business that set a webhook URL; never fails the caller. */
export async function emit(businessId, event, data) {
  try {
    const b = await Business.findById(businessId, {webhook: 1}).lean();
    if (!b?.webhook?.url) return;
    const body = JSON.stringify({event, at: new Date().toISOString(), data});
    await WebhookDelivery.create({businessId: String(businessId), event, body});
  } catch (err) {
    console.error('webhook queue', event, err.message);
  }
}

/** Sends what is due. Each delivery is claimed for a minute first, so two copies never send it twice at once. */
export async function deliverDue(now = new Date()) {
  const due = await WebhookDelivery.find({status: 'pending', nextAt: {$lte: now}}, {_id: 1})
    .limit(100)
    .lean();
  for (const {_id} of due) {
    const d = await WebhookDelivery.findOneAndUpdate(
      {_id, status: 'pending', $or: [{lockUntil: null}, {lockUntil: {$lt: now}}]},
      {$set: {lockUntil: new Date(+now + MINUTE)}, $inc: {tries: 1}},
      {new: true},
    );
    if (!d) continue;
    const b = await Business.findById(d.businessId, {webhook: 1}).lean();
    let code = 0;
    if (b?.webhook?.url) {
      code = await fetch(b.webhook.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-bharatid-event': d.event,
          'x-bharatid-signature': signature(webhookSecret(b), d.body),
        },
        body: d.body,
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      }).then(
        (r) => r.status,
        () => 0,
      );
    }
    const ok = code >= 200 && code < 300;
    await WebhookDelivery.updateOne(
      {_id: d._id},
      {
        $set: {
          lastCode: code,
          status: ok ? 'sent' : d.tries >= MAX_TRIES || !b?.webhook?.url ? 'failed' : 'pending',
          nextAt: new Date(+now + MINUTE * 2 ** d.tries), // 2, 4, 8 … minutes
        },
        $unset: {lockUntil: 1},
      },
    );
  }
  return due.length;
}

export const startWebhooks = () => runEvery('business webhooks', MINUTE, deliverDue, 20_000);
