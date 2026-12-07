// The start-a-business journey reads each step's state from the person's own records.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {START_STEPS, journeyProgress, stepState} from './startBusiness.js';

const step = (id) => START_STEPS.find((s) => s.id === id);

test('each step reads its own record', () => {
  assert.equal(stepState(step('bharat-id'), {idStatus: 'approved'}), 'done');
  assert.equal(stepState(step('bharat-id'), {idStatus: 'draft'}), 'started');
  assert.equal(stepState(step('bharat-id'), {}), 'todo');
  const orders = [
    {serviceSlug: 'llp-registration', status: 'cancelled'},
    {serviceSlug: 'gst-registration', status: 'in_progress'},
    {serviceSlug: 'udyam-msme', status: 'pending_payment'},
    {serviceSlug: 'talk-to-ca', status: 'completed'},
  ];
  assert.equal(stepState(step('register'), {orders}), 'todo'); // a cancelled order is not progress
  assert.equal(stepState(step('gst'), {orders}), 'started');
  assert.equal(stepState(step('udyam'), {orders}), 'todo'); // unpaid
  assert.equal(stepState(step('accounts'), {orders}), 'done');
  assert.equal(stepState(step('capital'), {shopStatus: 'rejected'}), 'todo');
  assert.equal(stepState(step('capital'), {shopStatus: 'invited'}), 'started');
});

test('progress counts only the needed steps', () => {
  const p = journeyProgress({idStatus: 'approved', shopStatus: 'approved'});
  assert.deepEqual(p, {done: 1, of: START_STEPS.filter((s) => !s.optional).length});
});
