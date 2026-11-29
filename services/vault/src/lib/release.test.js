// Tests for release.js: who stands in for whom, and each nominee's share of an item.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {idsFor, shareOf} from './release.js';

test('a backup takes a skipped nominee’s items, and only theirs', () => {
  const people = [
    {_id: 'a', backupFor: 'b'},
    {_id: 'b', backupFor: null},
  ];
  assert.deepEqual(idsFor('a', [], people), ['a']);
  assert.deepEqual(idsFor('a', ['b'], people), ['a', 'b']);
  assert.deepEqual(idsFor('b', ['a'], people), ['b']);
});

test('shares add up across the ids a nominee receives for', () => {
  const item = {
    to: [
      {id: 'a', share: 60},
      {id: 'b', share: 40},
    ],
  };
  assert.equal(shareOf(item, ['a']), 60);
  assert.equal(shareOf(item, ['a', 'b']), 100);
  assert.equal(shareOf({to: []}, ['bharat-id']), 100);
  assert.equal(shareOf({}, ['a']), 0);
});
