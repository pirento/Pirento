// The data download never carries sealed bytes or secret fields.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scrub} from './export.js';

test('scrub drops bytes and secret fields, keeps the rest', () => {
  const at = new Date();
  const out = scrub({
    _id: {_bsontype: 'ObjectId', toString: () => 'abc'},
    name: 'Asha',
    at,
    file: {iv: Buffer.from('x'), tag: Buffer.from('y'), data: Buffer.from('z'), blobKey: 'k', name: 'a.pdf'},
    passwordHash: 'h',
    lines: [{amount: 5, token: 't'}],
  });
  assert.deepEqual(out, {_id: 'abc', name: 'Asha', at, file: {name: 'a.pdf'}, lines: [{amount: 5}]});
});
