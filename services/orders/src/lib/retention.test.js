// Tests for retention.js: cohorts by first month and products bought together.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {customerNumbers} from './retention.js';

test('cohorts count who came back, pairs count people buying both', () => {
  const now = new Date('2026-03-15');
  const n = customerNumbers(
    [
      {first: new Date('2026-01-05'), months: ['2026-01', '2026-02'], products: ['legal', 'ai']},
      {first: new Date('2026-01-20'), months: ['2026-01', '2026-03'], products: ['legal', 'ai', 'vault']},
      {first: new Date('2026-02-02'), months: ['2026-02'], products: ['legal']},
      {first: new Date('2025-01-02'), months: ['2025-01'], products: ['green']}, // too old for a cohort
    ],
    {now},
  );
  assert.deepEqual(n.cohorts, [
    {month: '2026-01', people: 2, back: [1, 1]},
    {month: '2026-02', people: 1, back: [0]},
  ]);
  assert.deepEqual(n.pairs[0], {products: ['ai', 'legal'], people: 2});
  assert.equal(n.repeat, 2);
  assert.equal(n.multiProduct, 2);
  assert.equal(n.buyers, 4);
});
