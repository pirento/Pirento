// First-answer targets: met, missed, due and late by priority.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replyState} from './supportSla.js';

test('a ticket is judged by its own priority', () => {
  const createdAt = '2026-12-01T00:00:00Z';
  const at = (h) => new Date(Date.parse(createdAt) + h * 3_600_000);
  assert.equal(replyState({createdAt, priority: 'high', firstReplyAt: at(3)}), 'met');
  assert.equal(replyState({createdAt, priority: 'high', firstReplyAt: at(5)}), 'missed');
  assert.equal(replyState({createdAt, priority: 'low'}, at(20)), 'due');
  assert.equal(replyState({createdAt, priority: 'medium'}, at(13)), 'late');
});
