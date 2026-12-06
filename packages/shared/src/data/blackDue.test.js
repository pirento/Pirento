// The returns a client owes: monthly or quarterly GST and last year's income tax, with their due dates.
import test from 'node:test';
import assert from 'node:assert/strict';
import {dueStatus, returnsDue} from './blackDue.js';

const at = (d) => new Date(`${d}T06:00:00Z`);

test('monthly GST: last month, due the 11th and the 20th', () => {
  const c = {services: ['gst'], gstFrequency: 'monthly'};
  assert.deepEqual(returnsDue(c, at('2026-12-06')), [
    {kind: 'gstr1', period: '2026-11', due: '2026-12-11'},
    {kind: 'gstr3b', period: '2026-11', due: '2026-12-20'},
  ]);
  assert.equal(returnsDue(c, at('2027-01-03'))[0].period, '2026-12');
  assert.deepEqual(returnsDue({services: ['gst'], gstFrequency: 'none'}, at('2026-12-06')), []);
});

test('QRMP: the quarter that ended, due the 13th and the 22nd of the month after', () => {
  const c = {services: ['gst'], gstFrequency: 'qrmp'};
  assert.deepEqual(
    returnsDue(c, at('2026-12-06')).map((x) => [x.period, x.due]),
    [
      ['2026-09', '2026-10-13'],
      ['2026-09', '2026-10-22'],
    ],
  );
  assert.equal(returnsDue(c, at('2027-02-01'))[0].due, '2027-01-13');
  assert.equal(returnsDue(c, at('2027-02-01'))[0].period, '2026-12');
});

test('income tax: last year, by the kind of client', () => {
  const due = (c, d) => returnsDue({services: ['itr'], ...c}, at(d))[0];
  assert.deepEqual(due({type: 'individual'}, '2026-12-06'), {kind: 'itr', period: '25-26', due: '2026-07-31'});
  assert.equal(due({type: 'proprietor'}, '2026-12-06').due, '2026-08-31');
  assert.equal(due({type: 'company'}, '2026-12-06').due, '2026-10-31');
  assert.equal(due({type: 'firm', audit: true}, '2026-12-06').due, '2026-10-31');
  assert.equal(due({type: 'individual'}, '2027-03-20').period, '25-26');
  assert.equal(due({type: 'individual'}, '2027-04-02').period, '26-27');
});

test('status from the filings: filed, started or late', () => {
  const item = {kind: 'gstr1', period: '2026-11', due: '2026-12-11'};
  assert.equal(dueStatus(item, [], at('2026-12-06')).late, false);
  assert.equal(dueStatus(item, [], at('2026-12-12')).late, true);
  assert.equal(
    dueStatus(item, [{kind: 'gstr1', period: '2026-11', status: 'ready'}], at('2026-12-06')).state,
    'started',
  );
  const filed = dueStatus(item, [{kind: 'gstr1', period: '2026-11', status: 'filed', ack: 'AA1'}], at('2026-12-30'));
  assert.deepEqual([filed.state, filed.late, filed.ack], ['filed', false, 'AA1']);
  assert.equal(dueStatus(item, [{kind: 'gstr1', period: '2026-11', status: 'failed'}], at('2026-12-06')).state, 'todo');
});
