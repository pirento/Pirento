// The books check finds double counts, repeats, bad sums and rates, credit without GSTIN and loose bank lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import {bookCheck} from './blackAudit.js';

test('each rule finds its problem and clean books find nothing', () => {
  const bill = (kind, number, x) => ({
    kind,
    bill: {number, party: 'Co', taxable: 10000, cgst: 900, sgst: 900, total: 11800, gstin: '09AAAAA1111A1Z5', ...x},
  });
  const found = bookCheck({
    invoices: [{number: 'AD/26-27/0001'}],
    uploads: [
      bill('sale', 'AD/26-27/0001'),
      bill('purchase', 'P1'),
      bill('purchase', 'P1'),
      bill('purchase', 'P2', {total: 15000}),
      bill('purchase', 'P3', {cgst: 700, sgst: 700, total: 11400}),
      bill('purchase', 'P4', {igst: 1800, total: 13600}),
      bill('purchase', 'P5', {gstin: ''}),
    ],
    txns: [{amount: 500}, {amount: -300}, {amount: 700, match: {id: 'x'}}],
    unread: 2,
  });
  assert.deepEqual(
    found.map((f) => f.id),
    ['double', 'dupes', 'sums', 'rates', 'heads', 'itc', 'unread', 'bankIn', 'bankOut'],
  );
  assert.deepEqual(found[0].items, ['AD/26-27/0001']);
  assert.deepEqual(found[5].items, ['P5']);
  assert.deepEqual(bookCheck({invoices: [], uploads: [bill('sale', 'S1')], txns: [{amount: 1, match: {id: 'y'}}]}), []);
});
