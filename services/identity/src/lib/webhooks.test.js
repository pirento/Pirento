// Tests for webhooks.js: the secret changes with its version, and the signature is the HMAC of the exact body.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {signature, webhookSecret} from './webhooks.js';

test('a webhook secret is per business and version; the signature is the body HMAC', () => {
  const a = webhookSecret({_id: 'b1', webhook: {version: 0}});
  assert.notEqual(a, webhookSecret({_id: 'b1', webhook: {version: 1}}));
  assert.notEqual(a, webhookSecret({_id: 'b2', webhook: {version: 0}}));
  const body = '{"event":"consent.approved"}';
  assert.equal(signature(a, body), `sha256=${crypto.createHmac('sha256', a).update(body).digest('hex')}`);
});
