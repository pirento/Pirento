// The VAPID header verifies with the public key, and only real push services are accepted.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {pushHostOk, vapidHeader} from './push.js';

test('vapid header is an ES256 JWT the public key verifies', () => {
  const {privateKey, publicKey} = crypto.generateKeyPairSync('ec', {namedCurve: 'P-256'});
  const pub = publicKey.export({format: 'der', type: 'spki'}).subarray(-65).toString('base64url');
  const h = vapidHeader('https://fcm.googleapis.com/fcm/send/abc', {pub, key: privateKey, subject: 'mailto:a@b.c'});
  const [, t, k] = h.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, pub);
  const [head, body, sig] = t.split('.');
  assert.equal(JSON.parse(Buffer.from(body, 'base64url')).aud, 'https://fcm.googleapis.com');
  const ok = crypto.verify(
    'sha256',
    Buffer.from(`${head}.${body}`),
    {key: publicKey, dsaEncoding: 'ieee-p1363'},
    Buffer.from(sig, 'base64url'),
  );
  assert.ok(ok);
});

test('only push services are allowed as endpoints', () => {
  assert.ok(pushHostOk('https://fcm.googleapis.com/fcm/send/x'));
  assert.ok(pushHostOk('https://web.push.apple.com/abc'));
  assert.equal(pushHostOk('http://fcm.googleapis.com/x'), false);
  assert.equal(pushHostOk('https://evil.example/fcm.googleapis.com'), false);
  assert.equal(pushHostOk('https://169.254.169.254/'), false);
});

test('vapid keys load from base64url environment values', async () => {
  const {privateKey, publicKey} = crypto.generateKeyPairSync('ec', {namedCurve: 'P-256'});
  process.env.VAPID_PUBLIC_KEY = publicKey.export({format: 'der', type: 'spki'}).subarray(-65).toString('base64url');
  process.env.VAPID_PRIVATE_KEY = privateKey.export({format: 'jwk'}).d;
  const {vapid} = await import('./push.js');
  const keys = vapid();
  const sig = crypto.sign('sha256', Buffer.from('x'), {key: keys.key, dsaEncoding: 'ieee-p1363'});
  assert.ok(crypto.verify('sha256', Buffer.from('x'), {key: publicKey, dsaEncoding: 'ieee-p1363'}, sig));
  delete process.env.VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
});
