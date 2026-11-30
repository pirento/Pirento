// Tests for qr.js: a token reads back, and any change to it fails.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {qrPublicKey, qrToken, readQr} from './qr.js';

test('a signed QR token reads back and a changed one does not', () => {
  const t = qrToken({bharatId: '1234567890', name: 'Asha V.', state: 'Delhi', issuedAt: new Date('2026-01-02')});
  assert.deepEqual(readQr(t).b, '1234567890');
  assert.equal(readQr(t).i, '2026-01-02');
  const [p, payload, sig] = t.split('.');
  const forged = Buffer.from(JSON.stringify({...readQr(t), b: '9999999999'})).toString('base64url');
  assert.equal(readQr(`${p}.${forged}.${sig}`), null);
  assert.equal(readQr(`${p}.${payload}.AAAA`), null);
  assert.equal(readQr('nonsense'), null);
  assert.equal(qrPublicKey().crv, 'Ed25519');
});
