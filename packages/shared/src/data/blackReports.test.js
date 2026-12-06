// Pirento Black reports: registers from billing software, the year by month, and what clients owe by age.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ageing, fyMonths, parseRegisterCsv, yearReport} from './blackReports.js';

test('reads a Tally-style sales register and skips its totals', () => {
  const csv = [
    'Sales Register,,,,,,,',
    'Date,Particulars,GSTIN/UIN,Voucher No.,Taxable Value,Integrated Tax Amount,Central Tax Amount,State Tax Amount,Invoice Value',
    '01-04-2026,Asha Traders,09ABCDE1234F1Z5,S/001,"10,000.00",0,900,900,"11,800.00"',
    '05-Apr-2026,"Ravi & Sons",27ABCDE1234F1Z5,S/002,5000,900,0,0,5900',
    ',Grand Total,,,15000,900,900,900,17700',
  ].join('\n');
  const {rows, error} = parseRegisterCsv(csv);
  assert.equal(error, undefined);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    date: '2026-04-01',
    number: 'S/001',
    party: 'Asha Traders',
    gstin: '09ABCDE1234F1Z5',
    taxable: 1_000_000,
    cgst: 90_000,
    sgst: 90_000,
    igst: 0,
    total: 1_180_000,
  });
  assert.equal(rows[1].party, 'Ravi & Sons');
  assert.equal(rows[1].igst, 90_000);
});

test('a register without a total column adds it up; a file without a header is refused', () => {
  const {rows} = parseRegisterCsv(
    'Invoice Date,Invoice No,Party Name,Taxable Value,CGST,SGST\n2026-05-02,7,Mehta,1000,90,90',
  );
  assert.equal(rows[0].total, 118_000);
  assert.match(parseRegisterCsv('a,b\n1,2').error, /header/);
});

test('the year runs April to March, with GST out less in and sales less purchases', () => {
  assert.deepEqual(fyMonths('26-27').slice(0, 2), ['2026-04', '2026-05']);
  assert.equal(fyMonths('26-27').at(-1), '2027-03');
  const r = yearReport(
    '26-27',
    [
      {side: 'out', date: '2026-04-10', taxable: 10_000, cgst: 900, sgst: 900, igst: 0},
      {side: 'in', date: '2026-04-12', taxable: 4_000, cgst: 0, sgst: 0, igst: 720},
      {side: 'out', date: '2027-04-01', taxable: 99_999, cgst: 0, sgst: 0, igst: 0}, // next year
    ],
    [
      {date: '2026-04-15', amount: 11_800},
      {date: '2026-04-20', amount: -4_720},
    ],
  );
  const apr = r.months[0];
  assert.equal(apr.gstNet, 1_800 - 720);
  assert.equal(apr.margin, 6_000);
  assert.equal(apr.bankIn, 11_800);
  assert.equal(apr.bankOut, 4_720);
  assert.equal(r.total.out.taxable, 10_000);
});

test('what clients owe is bucketed by age', () => {
  const a = ageing(
    [
      {date: '2026-12-01', party: 'A', open: 100},
      {date: '2026-10-20', party: 'B', open: 200},
      {date: '2026-06-01', party: 'A', open: 300},
      {date: '2026-06-01', party: 'C', open: 0},
    ],
    '2026-12-06',
  );
  assert.deepEqual(a.buckets, {d30: 100, d60: 200, d90: 0, older: 300});
  assert.deepEqual(a.parties[0], {party: 'A', open: 400});
});
