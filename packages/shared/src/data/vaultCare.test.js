// Tests for vaultCare.js: people, splits, nominee gaps, calendar dates and claim guides.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {claimGuide, datesOf, missesNominee, personProblem, splitProblem} from './vaultCare.js';

test('a person needs an English name, a relation and a mobile', () => {
  const ok = {role: 'nominee', name: 'Asha Verma', relation: 'Daughter', mobile: '9876543210'};
  assert.equal(personProblem(ok), '');
  assert.match(personProblem({...ok, name: 'आशा'}), /English/);
  assert.match(personProblem({...ok, mobile: '12345'}), /mobile/);
  assert.match(personProblem({...ok, role: 'owner'}), /nominee/);
});

test('a split adds up to 100, each nominee once', () => {
  assert.equal(splitProblem([]), '');
  assert.equal(
    splitProblem([
      {id: 'a', share: 60},
      {id: 'b', share: 40},
    ]),
    '',
  );
  assert.match(splitProblem([{id: 'a', share: 50}]), /100/);
  assert.match(
    splitProblem([
      {id: 'a', share: 50},
      {id: 'a', share: 50},
    ]),
    /once/,
  );
  assert.match(splitProblem([{id: 'a', share: 100.5}]), /1 to 100/);
});

test('nominee gaps, dates and guides follow the record kind', () => {
  assert.equal(missesNominee('bank', {bank: 'SBI'}), true);
  assert.equal(missesNominee('bank', {nominee: 'Asha'}), false);
  assert.equal(missesNominee('note', {}), false);
  assert.deepEqual(datesOf('insurance', {renewal: '2027-01-05'}), [{label: 'Next renewal', on: '2027-01-05'}]);
  assert.deepEqual(datesOf('insurance', {renewal: 'soon'}), []);
  assert.equal(claimGuide('stock').title, claimGuide('etf').title);
  assert.ok(claimGuide('dream').steps.length > 0);
});
