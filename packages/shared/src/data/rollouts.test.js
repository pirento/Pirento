// Gradual rollouts: no setting means open, the team sees narrowed features, and a share is stable per person.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bucketOf, rolledOut} from './rollouts.js';

test('rolledOut', () => {
  assert.equal(rolledOut([], 'hindi', {}), true);
  assert.equal(rolledOut([{id: 'hindi', mode: 'off'}], 'hindi', {staff: true}), false);
  assert.equal(rolledOut([{id: 'hindi', mode: 'staff'}], 'hindi', {userId: 'u1'}), false);
  assert.equal(rolledOut([{id: 'hindi', mode: 'staff'}], 'hindi', {userId: 's', staff: true}), true);
  assert.equal(rolledOut([{id: 'hindi', mode: 'some', percent: 100}], 'hindi', {}), false); // signed out
  assert.equal(rolledOut([{id: 'hindi', mode: 'some', percent: 0}], 'hindi', {userId: 'u1'}), false);
  assert.equal(rolledOut([{id: 'hindi', mode: 'some', percent: 100}], 'hindi', {userId: 'u1'}), true);
});

test('bucketOf is stable and spread', () => {
  assert.equal(bucketOf('hindi', 'u1'), bucketOf('hindi', 'u1'));
  const ins = Array.from({length: 2000}, (_, i) => bucketOf('hindi', `user${i}`) < 25).filter(Boolean).length;
  assert.ok(ins > 400 && ins < 600, String(ins));
});
