// Presumptive income: 6% / 8% for a business, 50% for a profession, and the higher limit only with little cash.
import test from 'node:test';
import assert from 'node:assert/strict';
import {presumptive} from './blackItr.js';

test('business: 6% of digital, 8% of cash; ₹3 crore limit only when cash is at most 5%', () => {
  const lakh = 1_00_000_00;
  assert.deepEqual(presumptive({receipts: 100 * lakh, cash: 0, kind: 'business'}), {
    least: 6 * lakh,
    limit: 300 * lakh,
    within: true,
    digital: 100 * lakh,
  });
  const mixed = presumptive({receipts: 250 * lakh, cash: 50 * lakh, kind: 'business'});
  assert.equal(mixed.least, 12 * lakh + 4 * lakh);
  assert.equal(mixed.within, false);
});

test('profession: half of receipts; cash above receipts is capped', () => {
  const r = presumptive({receipts: 60_00_000_00, cash: 99_00_000_00, kind: 'profession'});
  assert.equal(r.least, 30_00_000_00);
  assert.equal(r.within, false);
  assert.equal(presumptive({receipts: 60_00_000_00, cash: 0, kind: 'profession'}).within, true);
});
