// Tests for triage.js.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {higher, leastBusy} from './triage.js';

test('the AI can raise a priority, never lower it', () => {
  assert.equal(higher('medium', 'high'), 'high');
  assert.equal(higher('high', 'low'), 'high');
  assert.equal(higher('low', 'medium'), 'medium');
});

test('a ticket goes to whoever has the least open work', () => {
  const staff = [
    {id: 'a', email: 'a@x'},
    {id: 'b', email: 'b@x'},
  ];
  assert.equal(leastBusy(staff, new Map([['a', 3]])).id, 'b');
  assert.equal(
    leastBusy(
      staff,
      new Map([
        ['a', 1],
        ['b', 1],
      ]),
    ).id,
    'a',
  );
  assert.equal(leastBusy([], new Map()), null);
});
