// Tests for internPlus.js: standing, streaks, names, handles, the LinkedIn link and job alert matching.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {alertMatches, handleProblem, linkedInUrl, shortName, standingOf, streakOf} from './internPlus.js';

test('points and badges come from the counts', () => {
  const s = standingOf({lessons: 10, tasks: 2, classes: 0, exams: 1, work: 0, internships: 0, best: 7});
  assert.equal(s.points, 10 * 2 + 2 * 10 + 50);
  assert.deepEqual(
    s.badges.map((b) => b.id),
    ['first-lesson', 'ten-lessons', 'exam-passed', 'week-streak'],
  );
});

test('a streak counts back from today, or yesterday when today is still empty', () => {
  const days = ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-20'];
  assert.deepEqual(streakOf(days, '2026-11-27'), {current: 3, best: 3});
  assert.deepEqual(streakOf(days, '2026-11-28'), {current: 3, best: 3});
  assert.deepEqual(streakOf(days, '2026-11-29'), {current: 0, best: 3});
  assert.deepEqual(streakOf([], '2026-11-29'), {current: 0, best: 0});
});

test('names, handles, LinkedIn and alerts', () => {
  assert.equal(shortName('Asha Kumari Verma'), 'Asha V.');
  assert.equal(shortName('Asha'), 'Asha');
  assert.equal(handleProblem('asha-v'), '');
  assert.match(handleProblem('-asha'), /letters/);
  assert.match(handleProblem('A'), /letters/);
  const url = new URL(linkedInUrl({code: 'PC-AB12', trackName: 'Web basics', issuedAt: '2026-03-05'}));
  assert.equal(url.searchParams.get('certId'), 'PC-AB12');
  assert.equal(url.searchParams.get('issueMonth'), '3');
  const o = {title: 'React intern', description: 'Build UI', location: 'Pune', track: 'web', mode: 'remote'};
  assert.equal(alertMatches({track: 'web', keyword: 'react'}, o), true);
  assert.equal(alertMatches({mode: 'onsite'}, o), false);
  assert.equal(alertMatches({keyword: 'react java'}, o), false);
});
