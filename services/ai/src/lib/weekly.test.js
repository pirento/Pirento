// Tests for weekly.js: the week's key, Sunday's send time, and a batch request without what a batch cannot carry.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {batchParams, isSendTime, weekKey} from './weekly.js';

test('one key a week; sent on Sunday from 10:00 India time', () => {
  assert.equal(weekKey(new Date('2026-11-29T06:00:00Z')), '2026-11-23'); // Sunday 11:30 IST
  assert.equal(weekKey(new Date('2026-11-30T06:00:00Z')), '2026-11-30'); // Monday
  assert.equal(isSendTime(new Date('2026-11-29T05:00:00Z')), true); // 10:30 IST Sunday
  assert.equal(isSendTime(new Date('2026-11-29T04:00:00Z')), false); // 09:30
  assert.equal(isSendTime(new Date('2026-11-28T06:00:00Z')), false); // Saturday
});

test('a batch request has a JSON schema and no fallbacks', () => {
  const p = batchParams({language: 'English', facts: {}}, 'claude-opus-5-5');
  assert.equal(p.fallbacks, undefined);
  assert.equal(p.betas, undefined);
  assert.equal(p.output_config.format.type, 'json_schema');
  assert.ok(p.output_config.format.schema.properties.note);
});
