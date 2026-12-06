// Pirento Green beyond the sponsorship: checks due, survival, anniversaries, the map, team codes, alerts and limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GREEN_GIFT_IDS,
  alertFires,
  anniversaryYears,
  checkProblem,
  checksDue,
  cleanCode,
  isGreenGift,
  limitFills,
  osmEmbed,
  pointOf,
  survivalPct,
  TEAM_CODE,
} from './greenPlus.js';
import {FIXED_QUESTION_IDS, checkoutQuestions} from '../orders/rules.js';

test('checks fall 6 and 12 months after planting, minus the ones written', () => {
  assert.deepEqual(checksDue('2026-01-31', []), [
    {months: 6, on: '2026-07-31'},
    {months: 12, on: '2027-01-31'},
  ]);
  assert.deepEqual(checksDue('2026-01-31', [{months: 6}]), [{months: 12, on: '2027-01-31'}]);
  assert.deepEqual(checksDue(null), []);
});

test('survival and a check’s answers', () => {
  assert.equal(survivalPct(9, 10), 90);
  assert.equal(survivalPct(0, 0), null);
  assert.equal(checkProblem({months: 6, alive: 4}, 5), null);
  assert.match(checkProblem({months: 6, alive: 6}, 5), /Only 5/);
  assert.ok(checkProblem({months: 0, alive: 1}, 5));
  assert.ok(checkProblem({months: 6, alive: -1}, 5));
});

test('anniversaries count whole years on the day; Feb 29 on Feb 28 in other years', () => {
  assert.equal(anniversaryYears('2025-03-10', '2026-03-10'), 1);
  assert.equal(anniversaryYears('2025-03-10', '2026-03-11'), 0);
  assert.equal(anniversaryYears('2026-03-10', '2026-03-10'), 0);
  assert.equal(anniversaryYears('2024-02-29', '2025-02-28'), 1);
  assert.equal(anniversaryYears('2024-02-29', '2028-02-29'), 4);
});

test('a point needs both coordinates in range', () => {
  assert.deepEqual(pointOf({lat: '12.9', lng: 77.5}), {lat: 12.9, lng: 77.5});
  assert.equal(pointOf({lat: 12.9}), null);
  assert.equal(pointOf({lat: 91, lng: 0}), null);
  assert.match(osmEmbed({lat: 1, lng: 2}), /marker=1,2/);
});

test('team codes skip the letters people misread', () => {
  assert.equal(cleanCode(' ab2c-d3ef '), 'AB2CD3EF');
  assert.ok(TEAM_CODE.test('AB2CD3EF'));
  assert.ok(!TEAM_CODE.test('AB0CD1EF'));
});

test('alerts and limit orders trigger at the edge', () => {
  assert.ok(alertFires({dir: 'above', price: 100}, 100));
  assert.ok(!alertFires({dir: 'above', price: 100}, 99));
  assert.ok(alertFires({dir: 'below', price: 100}, 90));
  assert.ok(limitFills({side: 'buy', limit: 100}, 100));
  assert.ok(!limitFills({side: 'buy', limit: 100}, 101));
  assert.ok(limitFills({side: 'sell', limit: 100}, 120));
  assert.ok(!limitFills({side: 'sell', limit: 100}, 99));
});

test('a Green checkout asks the optional gift questions, which admin may not reuse', () => {
  const ids = checkoutQuestions('green', 'green-x', []).map((q) => q.id);
  for (const id of GREEN_GIFT_IDS) {
    assert.ok(ids.includes(id));
    assert.ok(FIXED_QUESTION_IDS.includes(id));
  }
  assert.ok(isGreenGift({intake: {giftName: 'Asha'}}));
  assert.ok(!isGreenGift({intake: {}}));
});
