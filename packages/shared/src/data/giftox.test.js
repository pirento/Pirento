// Giftox rules: recipient lists, delivery dates, bulk prices, a box of your own and saved dates.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRANDABLE,
  bulkDiscount,
  bulkPct,
  cleanRecipient,
  customBoxOf,
  deliverOnProblem,
  giftQuestions,
  nextOccurrence,
  recipientProblem,
  recipientsFromCsv,
  remindOn,
  shipFromOf,
  tiersProblem,
} from './giftox.js';
import {FIXED_QUESTION_IDS, checkAnswers, checkoutQuestions, validateIntake} from '../orders/rules.js';
import {servicesFor} from '../catalog/services.js';

test('a recipient is cleaned and checked; no address means they fill it in', () => {
  const r = cleanRecipient({name: ' Asha  Verma ', mobile: '+91 98765-43210', state: 'uttar pradesh'});
  assert.equal(r.name, 'Asha Verma');
  assert.equal(r.mobile, '9876543210');
  assert.equal(r.state, 'Uttar Pradesh');
  assert.equal(recipientProblem({...r, state: ''}), null); // no address: a link asks for it
  assert.match(recipientProblem(r), /full address/); // a state without an address
  assert.match(recipientProblem({...r, mobile: '12345'}), /mobile/);
  const full = {...r, address: '12 MG Road, Lucknow', pincode: '226001'};
  assert.equal(recipientProblem(full), null);
  assert.match(recipientProblem({...full, pincode: '22600'}), /PIN/);
});

test('a CSV of recipients: header skipped, quotes kept, bad rows named by line', () => {
  const csv = [
    'name,mobile,email,address,pincode,state',
    'Asha,9876543210,,"12, MG Road, Lucknow",226001,Uttar Pradesh',
    'Ravi,9123456780,ravi@example.com,,,',
    'No phone,,,,,',
  ].join('\r\n');
  const {rows, problems} = recipientsFromCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].address, '12, MG Road, Lucknow');
  assert.equal(rows[1].address, '');
  assert.deepEqual(
    problems.map((p) => p.line),
    [4],
  );
});

test('delivery dates: from 3 days ahead to 90, booked 3 days before', () => {
  const now = new Date('2026-12-05T10:00:00+05:30');
  assert.match(deliverOnProblem('2026-12-07', now), /at least 3 days/);
  assert.equal(deliverOnProblem('2026-12-08', now), null);
  assert.match(deliverOnProblem('2027-03-10', now), /within 90/);
  assert.match(deliverOnProblem('2026-02-30', now), /Choose/);
  assert.equal(shipFromOf('2026-12-20').toISOString(), '2026-12-16T18:30:00.000Z'); // 17 Dec, 00:00 India
});

test('bulk tiers: the best reached, checked when set, rounded down to the rupee', () => {
  const tiers = [
    {min: 25, pct: 5},
    {min: 100, pct: 10},
  ];
  assert.equal(bulkPct(tiers, 24), 0);
  assert.equal(bulkPct(tiers, 120), 10);
  assert.equal(bulkPct([], 500), 0);
  assert.equal(bulkDiscount(149_900 * 3, 5), 22_400); // ₹224.85 → ₹224
  assert.equal(tiersProblem(tiers), null);
  assert.match(tiersProblem([{min: 1, pct: 5}]), /2 to/);
  assert.match(tiersProblem([{min: 5, pct: 60}]), /50%/);
  assert.match(
    tiersProblem([
      {min: 5, pct: 5},
      {min: 5, pct: 6},
    ]),
    /same number/,
  );
});

test('a box of your own: 2 to 8 live items, priced from them plus the fee', () => {
  const items = [
    {id: 'a', name: 'Candle', price: 30_000, active: true},
    {id: 'b', name: 'Tea', price: 45_000, active: true},
    {id: 'c', name: 'Old', price: 10_000, active: false},
  ];
  const box = customBoxOf(
    items,
    [
      {id: 'a', qty: 2},
      {id: 'b', qty: 1},
    ],
    5_000,
  );
  assert.equal(box.total, 110_000);
  assert.match(customBoxOf(items, [{id: 'a', qty: 1}]).error, /2 to 8/);
  assert.match(
    customBoxOf(items, [
      {id: 'a', qty: 1},
      {id: 'c', qty: 1},
    ]).error,
    /no longer/,
  );
  assert.match(
    customBoxOf(items, [
      {id: 'a', qty: 1},
      {id: 'a', qty: 1},
    ]).error,
    /twice/,
  );
});

test('saved dates: this year or next, Feb 29 on Feb 28, a one-off once', () => {
  const now = new Date('2026-12-05T10:00:00+05:30');
  assert.equal(nextOccurrence({date: '2020-12-20', yearly: true}, now), '2026-12-20');
  assert.equal(nextOccurrence({date: '2020-03-01', yearly: true}, now), '2027-03-01');
  assert.equal(nextOccurrence({date: '2024-02-29', yearly: true}, now), '2027-02-28');
  assert.equal(nextOccurrence({date: '2026-11-01', yearly: false}, now), null);
  assert.equal(remindOn('2026-12-20'), '2026-12-06');
});

test('gift questions: the address for one box, the sender for many; optional ones may stay empty', () => {
  const slug = BRANDABLE[0];
  const one = checkoutQuestions('giftox', slug);
  assert.ok(one.some((q) => q.id === 'address' && q.required));
  assert.ok(one.some((q) => q.id === 'branding'));
  const many = checkoutQuestions('giftox', slug, undefined, {bulk: true});
  assert.ok(!many.some((q) => q.id === 'address'));
  assert.ok(many.some((q) => q.id === 'fromName' && q.required));
  for (const q of [...giftQuestions(slug), ...giftQuestions(slug, {bulk: true})])
    assert.ok(FIXED_QUESTION_IDS.includes(q.id));
  const {answers, error} = checkAnswers(giftQuestions('x', {bulk: true}), {fromName: 'Acme'});
  assert.equal(error, undefined);
  assert.deepEqual(answers, {fromName: 'Acme'});
  assert.match(
    checkAnswers(giftQuestions('x', {bulk: true}), {fromName: 'Acme', message: 'x'.repeat(301)}).error,
    /300/,
  );
});

test('a gift checkout refuses a delivery date too soon', () => {
  const service = servicesFor('giftox')[0];
  const base = {
    phone: '9876543210',
    recipientName: 'Asha',
    address: '12 MG Road, Lucknow',
    pincode: '226001',
    state: 'Uttar Pradesh',
    occasion: 'Festival gifting',
    whoFor: 'A gift for someone',
    timeline: 'As soon as possible',
    ...(BRANDABLE.includes(service.slug) && {branding: 'No'}),
  };
  assert.equal(validateIntake(service, base).error, undefined);
  assert.match(validateIntake(service, {...base, deliverOn: '2000-01-01'}).error, /delivery date/);
});
