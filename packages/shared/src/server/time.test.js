// India's calendar: the day and last month, whatever the server's own clock zone.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {indiaDay, lastIndiaMonth} from './time.js';

test('the India day turns at India midnight', () => {
  assert.equal(indiaDay(new Date('2026-11-28T18:29:00Z')), '2026-11-28');
  assert.equal(indiaDay(new Date('2026-11-28T18:30:00Z')), '2026-11-29');
});
test('last month in India turns at India midnight, and January looks back to December', () => {
  const jan = lastIndiaMonth(new Date('2026-01-02T10:00:00Z'));
  assert.equal(jan.month, '2025-12');
  assert.equal(jan.from.toISOString(), '2025-11-30T18:30:00.000Z');
  assert.equal(jan.to.toISOString(), '2025-12-31T18:30:00.000Z');
  // 1 March 00:30 India time is still 28 February in UTC: it is March in India.
  assert.equal(lastIndiaMonth(new Date('2026-02-28T19:00:00Z')).month, '2026-02');
});
