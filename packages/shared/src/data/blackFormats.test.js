// Pirento Black's fixed formats: every template lays out, asks its format's questions and signs the right people.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BLACK_DOCS, answerProblem, blackDoc, signersOf} from './black.js';
import {FORMATS, fieldsOf, fixedBody, layoutDoc, monthsBetween} from './blackFormats.js';

const filled = (t) =>
  Object.fromEntries(
    fieldsOf(t).map((f) => [
      f.id,
      f.choice
        ? f.choice[0]
        : f.month
          ? '2026-04'
          : f.date
            ? '2026-04-01'
            : f.din
              ? '01234567'
              : f.pan
                ? 'ABCDE1234F'
                : f.mobile
                  ? '9876543210'
                  : f.number
                    ? '12000'
                    : `${f.id} value`,
    ]),
  );

test('every template has a format that lays out a whole page', () => {
  for (const t of BLACK_DOCS) {
    assert.ok(FORMATS[t.format], t.id);
    const a = filled(t);
    const blocks = layoutDoc(t, a, ['1. That the first clause.'], '2026-04-02T06:00:00Z');
    const text = JSON.stringify(blocks);
    assert.ok(!/undefined|null|NaN/.test(text), `${t.id}: ${text.match(/.{40}(undefined|null|NaN).{20}/)?.[0]}`);
    assert.ok(
      blocks.some((b) => b.k === 'sign'),
      `${t.id} has a signature block`,
    );
    assert.ok(text.includes('2 April 2026'), `${t.id} prints the date`);
    const ids = fieldsOf(t).map((f) => f.id);
    assert.equal(new Set(ids).size, ids.length, `${t.id} asks each question once`);
  }
});

test('an affidavit has its verification and notary space; an empty one shows blanks', () => {
  const t = blackDoc('affidavit');
  const blocks = layoutDoc(t, {}, [], null);
  const text = blocks.map((b) => b.t ?? '').join(' ');
  assert.match(text, /VERIFICATION/);
  assert.match(text, /Notary Public/);
  assert.match(text, /\(the day you pay\)/);
  assert.match(text, /I, __________/);
});

test('rent receipts are written from the answers, one a month, no AI', () => {
  assert.deepEqual(monthsBetween('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.equal(monthsBetween('2026-01', '2027-06').length, 12);
  const t = blackDoc('rent-receipt');
  const body = fixedBody(t, {
    ...filled(t),
    fromMonth: '2026-04',
    toMonth: '2026-06',
    rent: '15000',
    tenant: 'Asha Verma',
  });
  assert.equal(body.length, 3);
  assert.match(body[0], /April 2026.*₹15,000 \(Rupees Fifteen Thousand Only\) from Asha Verma/);
  assert.equal(fixedBody(blackDoc('nda'), {}), null);
});

test('witnesses with a mobile sign too; optional answers may stay empty', () => {
  const t = blackDoc('rent-agreement');
  const s = signersOf(t, {...filled(t), witness2Name: '', witness2Mobile: ''});
  assert.deepEqual(
    s.map((x) => x.role),
    ['Owner', 'Tenant', 'Witness 1'],
  );
  assert.equal(answerProblem({label: 'PAN', pan: true, optional: true}, ''), null);
  assert.equal(answerProblem({label: 'PAN', pan: true}, 'abc'), 'PAN: a PAN like ABCDE1234F');
  assert.equal(answerProblem({label: 'Rel', choice: ['S/o']}, 'X/o'), 'Rel: pick one of the choices');
});
