// Browser push for bell notices (Web Push with VAPID, no library). Pushes carry no payload, so nothing about the
// notice passes through the browser's push service; the service worker shows "a new notice" and opens the bell.
import crypto from 'node:crypto';
import {env} from '@pirento/shared/server';
import {PushSub} from '../models/PushSub.js';

const b64u = (buf) => Buffer.from(buf).toString('base64url');

// Push services browsers use; any other host is refused, so a subscription can never point the server elsewhere.
const PUSH_HOSTS = [
  /(^|\.)fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
];
export const pushHostOk = (endpoint) => {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
};

/** VAPID keys from the environment (base64url: the 65-byte public point, the 32-byte private scalar); null when unset. */
export function vapid() {
  const pub = env('VAPID_PUBLIC_KEY', '');
  const priv = env('VAPID_PRIVATE_KEY', '');
  if (!pub || !priv) return null;
  const point = Buffer.from(pub, 'base64url');
  const key = crypto.createPrivateKey({
    key: {kty: 'EC', crv: 'P-256', d: priv, x: b64u(point.subarray(1, 33)), y: b64u(point.subarray(33, 65))},
    format: 'jwk',
  });
  return {pub, key, subject: env('VAPID_SUBJECT', 'mailto:hello@pirento.com')};
}

/** The Authorization header for one push service: a 12-hour ES256 JWT for its origin. */
export function vapidHeader(endpoint, keys, now = Date.now()) {
  const head = b64u(JSON.stringify({typ: 'JWT', alg: 'ES256'}));
  const body = b64u(
    JSON.stringify({aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: keys.subject}),
  );
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), {key: keys.key, dsaEncoding: 'ieee-p1363'});
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.pub}`;
}

/** Wakes each of the person's browsers; a subscription the push service no longer knows is dropped. Never throws. */
export async function pushTo(userId) {
  const keys = vapid();
  if (!keys) return;
  const subs = await PushSub.find({userId}).lean();
  await Promise.all(
    subs.map(async (s) => {
      try {
        const res = await fetch(s.endpoint, {
          method: 'POST',
          headers: {
            authorization: vapidHeader(s.endpoint, keys),
            ttl: '86400',
            urgency: 'normal',
            'content-length': '0',
          },
          signal: AbortSignal.timeout(5000),
        });
        if (res.status === 404 || res.status === 410) await PushSub.deleteOne({_id: s._id});
      } catch (err) {
        console.error('push', err.message);
      }
    }),
  );
}
