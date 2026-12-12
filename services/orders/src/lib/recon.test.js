// The reconciliation's matching: amounts, payments we do not know, and ours Razorpay did not list.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dayBounds, matchPayments} from './recon.js';

test('matches by payment id, and flags unknown, wrong amounts and missing', () => {
  const bounds = dayBounds('2026-12-01');
  const inDay = new Date(bounds.from.getTime() + 3_600_000);
  const r = matchPayments(
    [
      {id: 'pay_a', amount: 500},
      {id: 'pay_b', amount: 900},
      {id: 'pay_x', amount: 100},
    ],
    [
      {paymentId: 'pay_a', amount: 500, orderNo: 1, paidAt: inDay},
      {paymentId: 'pay_b', amount: 1000, topupId: 't1', paidAt: inDay},
      {paymentId: 'pay_m', amount: 300, orderNo: 2, paidAt: inDay},
      {paymentId: 'pay_other_day', amount: 300, orderNo: 3, paidAt: new Date(bounds.to.getTime() + 60_000)},
    ],
    bounds,
  );
  assert.deepEqual(r.matched, {count: 1, amount: 500});
  assert.deepEqual(r.razorpay, {count: 3, amount: 1500});
  assert.deepEqual(
    r.problems.map((p) => `${p.kind}:${p.paymentId}`),
    ['amount:pay_b', 'unknown:pay_x', 'missing:pay_m'],
  );
  assert.equal(dayBounds('2026-12-01').from.toISOString(), '2026-11-30T18:30:00.000Z');
});
