// The profit and loss account counts headed bank lines, keeps balance sheet heads apart and shows what is unheaded.
import test from 'node:test';
import assert from 'node:assert/strict';
import {headProblem, headsFor, profitAndLoss} from './blackLedger.js';

test('a head must fit the way the money went', () => {
  assert.equal(headProblem('rent', -5000), null);
  assert.match(headProblem('rent', 5000), /going out/);
  assert.equal(headProblem('transfer', 5000), null);
  assert.match(headProblem('nope', 1), /list/);
  assert.ok(headsFor(100).every(([, h]) => h.side !== 'out'));
});

test('profit and loss from the books and headed bank lines', () => {
  const total = {out: {taxable: 1_000_000}, in: {taxable: 600_000}};
  const pl = profitAndLoss(total, [
    {amount: -100_000, head: 'rent'},
    {amount: -50_000, head: 'rent'},
    {amount: 20_000, head: 'interestIn'},
    {amount: 500_000, head: 'capital'},
    {amount: -30_000, head: 'drawings'},
    {amount: -7_000},
    {amount: 9_000, head: 'x'},
  ]);
  assert.equal(pl.gross, 400_000);
  assert.deepEqual(pl.expenses, [{head: 'rent', label: 'Rent', amount: 150_000}]);
  assert.equal(pl.net, 400_000 + 20_000 - 150_000);
  assert.deepEqual(
    pl.apart.map((r) => [r.head, r.amount]),
    [
      ['capital', 500_000],
      ['drawings', -30_000],
    ],
  );
  assert.deepEqual(pl.loose, {count: 2, in: 9_000, out: 7_000});
});
