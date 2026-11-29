// Tests for legalDesk.js: consultations, quote parts, reminders and the DIY documents.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSULTATION_SLUGS,
  DIY_TEMPLATES,
  diyTemplate,
  diyValues,
  isConsultation,
  milestonesProblem,
  reminderDue,
} from './legalDesk.js';

test('consultations come from the catalogue area', () => {
  assert.ok(CONSULTATION_SLUGS.length > 0);
  assert.ok(isConsultation(CONSULTATION_SLUGS[0]));
  assert.equal(isConsultation('gst-registration'), false);
});

test('a quote has 1 to 6 parts, each titled and priced', () => {
  assert.equal(milestonesProblem([{title: 'Filing', amountRupees: 5000}]), '');
  assert.match(milestonesProblem([]), /1 to 6/);
  assert.match(milestonesProblem([{title: '', amountRupees: 10}]), /title/);
  assert.match(milestonesProblem([{title: 'x', amountRupees: 0}]), /amount/);
});

test('the reminder due is the smallest window the date is inside', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const inDays = (d) => new Date(now.getTime() + d * 86_400_000);
  assert.equal(reminderDue(inDays(70), [60, 30, 7], now), null);
  assert.equal(reminderDue(inDays(45), [60, 30, 7], now), 60);
  assert.equal(reminderDue(inDays(5), [60, 30, 7], now), 7);
  assert.equal(reminderDue(inDays(-1), [60, 30, 7], now), null);
});

test('DIY documents check every field and print the words', () => {
  const t = diyTemplate('affidavit');
  assert.match(diyValues(t, {}).error, /needed/);
  const input = {
    name: 'Asha Verma',
    mobile: '9876543210',
    parent: 'Ravi',
    age: '34',
    address: 'Lucknow',
    statement: 'I live here.',
  };
  const {values, error} = diyValues(t, input);
  assert.equal(error, undefined);
  assert.ok(t.lines(values).some((l) => l.includes('Asha Verma')));
  assert.match(diyValues(t, {...input, mobile: '123'}).error, /mobile/);
  for (const tpl of DIY_TEMPLATES) {
    assert.ok(tpl.price > 0 && tpl.parties.every((p) => tpl.fields.some((f) => f.id === p.mobile)));
  }
});
