// Legal home: the calendar picks the right dates, and every fact names a service that exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import {LEGAL_ENTITY_TYPES, DUE_DATES, upcomingDueDates} from './legalHome.js';
import {servicesFor} from '../catalog/services.js';

test('upcoming due dates: monthly ones and a yearly one across the new year', () => {
  const list = upcomingDueDates(new Date('2026-12-05T10:00:00+05:30'), 45);
  const dates = list.map((d) => d.date);
  assert.ok(dates.includes('2026-12-07'));
  assert.ok(dates.includes('2026-12-31')); // GSTR-9
  assert.ok(dates.includes('2027-01-11'));
  assert.ok(!dates.some((d) => d < '2026-12-05' || d > '2027-01-19'));
  assert.deepEqual(dates, [...dates].sort());
});

test('a date today counts; yesterday does not', () => {
  const dates = upcomingDueDates(new Date('2026-12-07T23:00:00+05:30'), 3).map((d) => d.date);
  assert.deepEqual(dates, ['2026-12-07']);
});

test('every service named on the Legal home is in the catalogue', () => {
  const slugs = new Set(servicesFor('legal').map((s) => s.slug));
  for (const x of [...LEGAL_ENTITY_TYPES, ...DUE_DATES]) assert.ok(slugs.has(x.slug), x.slug);
});
