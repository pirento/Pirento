// Tests for team.js: the order of the roles.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atLeast} from './team.js';

test('an owner may do what a manager may, a manager what a cashier may, never the reverse', () => {
  assert.ok(atLeast('owner', 'manager') && atLeast('manager', 'cashier') && atLeast('cashier', 'cashier'));
  assert.ok(!atLeast('cashier', 'manager') && !atLeast('manager', 'owner') && !atLeast(undefined, 'cashier'));
});
