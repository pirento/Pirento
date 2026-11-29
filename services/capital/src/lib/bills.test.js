// Tests for the due date and the default rule.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dueAfter} from './bills.js';
import {pastDefault} from './collect.js';

test('due 3 to 5 days after the month ends, whatever the setting', () => {
  const end = new Date('2026-12-01T00:00:00+05:30');
  assert.equal(dueAfter(end, 5).toISOString(), new Date('2026-12-06T00:00:00+05:30').toISOString());
  assert.equal(dueAfter(end, 1).toISOString(), new Date('2026-12-04T00:00:00+05:30').toISOString());
  assert.equal(dueAfter(end, 9).toISOString(), new Date('2026-12-06T00:00:00+05:30').toISOString());
});

test('a default only after the days past due, and only for an unpaid bill', () => {
  const due = new Date('2026-12-06T00:00:00Z');
  const bill = {status: 'signed', dueAt: due};
  assert.equal(pastDefault(bill, 7, new Date('2026-12-12T23:00:00Z')), false);
  assert.equal(pastDefault(bill, 7, new Date('2026-12-13T00:00:01Z')), true);
  assert.equal(pastDefault({...bill, status: 'paid'}, 7, new Date('2027-01-30T00:00:00Z')), false);
  assert.equal(pastDefault({...bill, status: 'collecting'}, 7, new Date('2027-01-30T00:00:00Z')), false);
});
