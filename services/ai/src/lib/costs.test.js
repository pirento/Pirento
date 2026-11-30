// Tests for costs.js: totals add up across rows.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {totalsBy} from './costs.js';

test('totals add up by the field asked', () => {
  const rows = [
    {day: 'd1', kind: 'chat', model: 'm', calls: 2, tokensIn: 10, tokensOut: 5, inr: 1},
    {day: 'd1', kind: 'triage', model: 'm', calls: 1, tokensIn: 4, tokensOut: 1, inr: 0.5},
    {day: 'd2', kind: 'chat', model: 'm', calls: 3, tokensIn: 6, tokensOut: 2, inr: 2},
  ];
  assert.deepEqual(totalsBy(rows, 'day').d1, {calls: 3, tokensIn: 14, tokensOut: 6, inr: 1.5});
  assert.equal(totalsBy(rows, 'kind').chat.calls, 5);
});
