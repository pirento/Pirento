// The webhook inbox keeps the exact bytes and only the signing headers.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isWebhook, webhookRow} from './webhooks.js';

const req = (headers) => ({
  method: 'POST',
  path: '/payments/razorpay/webhook',
  rawBody: Buffer.from('{"event":"payment.captured"}'),
  body: {event: 'payment.captured'},
  get: (h) => headers[h],
});

test('a webhook row keeps the body, the event and the signature, not other headers', () => {
  const row = webhookRow('orders', req({'x-razorpay-signature': 'abc', authorization: 'Bearer x'}), 200);
  assert.equal(row.body, '{"event":"payment.captured"}');
  assert.equal(row.event, 'payment.captured');
  assert.deepEqual(row.headers, {'x-razorpay-signature': 'abc'});
  assert.equal(row.cut, false);
  assert.ok(isWebhook(req({})));
  assert.ok(!isWebhook({method: 'POST', path: '/business/me/webhook/rotate'}));
});
