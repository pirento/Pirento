// The launch checklist: every check is well formed, and launchState reads env answers and ticks rightly.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LAUNCH_CHECKS, LAUNCH_ENV, LAUNCH_GROUPS, LAUNCH_TICKS, launchState} from './launch.js';

test('every check has a known group, a unique id, and its sign-off exists', () => {
  const ids = LAUNCH_CHECKS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of LAUNCH_CHECKS) {
    assert.ok(LAUNCH_GROUPS.includes(c.group), c.id);
    if (c.env || c.flag) assert.ok(c.service, c.id);
    if (c.after) assert.ok(LAUNCH_TICKS.includes(c.after), c.id);
  }
  assert.ok(LAUNCH_ENV.includes('CAPITAL_LENDING'));
});

test('launchState', () => {
  const keys = LAUNCH_CHECKS.find((c) => c.id === 'keys-ai');
  const flag = LAUNCH_CHECKS.find((c) => c.id === 'flag-capital');
  const sign = LAUNCH_CHECKS.find((c) => c.id === 'legal-capital');
  assert.equal(launchState(keys, {}, []), 'unknown');
  assert.equal(launchState(keys, {ai: {ANTHROPIC_API_KEY: ''}}, []), 'missing');
  assert.equal(launchState(keys, {ai: {ANTHROPIC_API_KEY: 'set'}}, []), 'done');
  assert.equal(launchState(flag, {capital: {CAPITAL_LENDING: 'set'}}, []), 'off');
  assert.equal(launchState(flag, {capital: {CAPITAL_LENDING: 'on'}}, []), 'early');
  assert.equal(launchState(flag, {capital: {CAPITAL_LENDING: 'on'}}, [{id: 'legal-capital'}]), 'done');
  assert.equal(launchState(sign, {}, []), 'waiting');
  assert.equal(launchState(sign, {}, [{id: 'legal-capital'}]), 'done');
});
