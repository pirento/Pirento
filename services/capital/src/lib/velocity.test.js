// Tests for velocity.js: the filter that keeps a customer within the day's entries and shops.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomFor} from './velocity.js';

test('room while under the entries limit, from a known shop or with a shop slot free', () => {
  const f = roomFor('shopA', {maxEntriesPerDay: 10, maxShopsPerDay: 3});
  assert.deepEqual(f.entries, {$lt: 10});
  assert.deepEqual(f.$or, [{shops: 'shopA'}, {'shops.2': {$exists: false}}]);
});
