// Tests for models.js: the model per job and the cost estimate.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HAIKU, OPUS, costInr, modelFor} from './models.js';

test('jobs pick their model, and admin can move one', () => {
  assert.equal(modelFor('shipAddress'), HAIKU);
  assert.equal(modelFor('review'), OPUS);
  assert.equal(modelFor('review', {review: 'haiku'}), HAIKU);
  assert.equal(modelFor('shipAddress', {shipAddress: 'opus'}), OPUS);
  assert.equal(modelFor('review', {review: 'nonsense'}), OPUS);
});

test('the cost estimate follows the model and halves for batch', () => {
  const opus = costInr({model: OPUS, tokensIn: 1_000_000, tokensOut: 0});
  assert.equal(opus, 4 * 85);
  assert.equal(costInr({model: OPUS, tokensIn: 1_000_000, batch: true}), opus / 2);
  assert.ok(costInr({model: HAIKU, tokensIn: 1_000_000}) < opus / 10);
});
