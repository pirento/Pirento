// Pirento Black books: invoice tax, statement CSVs and matching receipts to invoices.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clientProblem,
  invoiceTotals,
  lineProblem,
  parseStatementCsv,
  statementDate,
  suggestMatches,
} from './blackBooks.js';

test('invoice totals split tax within a state and across states', () => {
  const lines = [
    {desc: 'Design', qty: 2, rate: 10_000_00, gst: 18},
    {desc: 'Books', qty: 1, rate: 333, gst: 5},
  ];
  const same = invoiceTotals(lines, true).totals;
  assert.deepEqual(same, {taxable: 20_003_33, cgst: 1_80_008, sgst: 1_80_009, igst: 0, total: 23_60_350});
  const other = invoiceTotals(lines, false).totals;
  assert.equal(other.igst, 3_60_017);
  assert.equal(other.total, same.total);
  assert.equal(lineProblem({desc: 'x', qty: 1, rate: 100, gst: 7}), 'GST rate must be 0, 0.25, 3, 5, 12, 18, 28 or 40');
  assert.equal(lineProblem({desc: 'x', qty: 1, rate: 100, gst: 18, hsn: '998314'}), null);
});

test('a client needs a state, from the GSTIN or given', () => {
  assert.equal(clientProblem({name: 'Acme'}), 'Give the client’s state, or their GSTIN');
  assert.equal(clientProblem({name: 'Acme', gstin: '09AAACA1234A1Z5'}), null);
  assert.equal(clientProblem({name: 'Acme', state: 'Delhi'}), null);
});

test('statement dates in the forms Indian banks use', () => {
  assert.equal(statementDate('05/04/2026'), '2026-04-05');
  assert.equal(statementDate('5-Apr-26'), '2026-04-05');
  assert.equal(statementDate('05 Apr 2026'), '2026-04-05');
  assert.equal(statementDate('2026-04-05'), '2026-04-05');
  assert.equal(statementDate('Opening balance'), null);
});

test('a statement CSV with debit and credit columns', () => {
  const csv = [
    'Account statement,,,,',
    'Txn Date,Narration,Chq/Ref No,Withdrawal Amt,Deposit Amt,Balance',
    '01/04/2026,Opening balance,,,,"1,000.00"',
    '02/04/2026,"NEFT-ACME PVT LTD-INV 7",UTR1,,"23,633.50","24,633.50"',
    '03/04/2026,UPI-RENT,,"5,000.00",,"19,633.50"',
    ',Total,,"5,000.00","23,633.50",',
  ].join('\n');
  const {lines} = parseStatementCsv(csv);
  assert.deepEqual(lines, [
    {date: '2026-04-02', narration: 'NEFT-ACME PVT LTD-INV 7', amount: 23_63_350, ref: 'UTR1'},
    {date: '2026-04-03', narration: 'UPI-RENT', amount: -5_00_000, ref: ''},
  ]);
  assert.ok(parseStatementCsv('a,b\n1,2').error);
});

test('one amount column with Cr and Dr', () => {
  const {lines} = parseStatementCsv('Date,Description,Amount\n02-04-2026,Salary,50000.00 Cr\n03-04-2026,ATM,2000Dr');
  assert.deepEqual(
    lines.map((l) => l.amount),
    [50_000_00, -2_000_00],
  );
});

test('receipts match open invoices of the same amount, by name when two fit', () => {
  const items = [
    {id: 'a', side: 'in', date: '2026-03-01', party: 'Acme Pvt Ltd', open: 1000},
    {id: 'b', side: 'in', date: '2026-03-05', party: 'Bharat Traders', open: 1000},
    {id: 'c', side: 'out', date: '2026-03-02', party: 'Paper Co', open: 500},
    {id: 'd', side: 'in', date: '2026-04-20', party: 'Late Ltd', open: 700},
  ];
  const txns = [
    {id: 1, date: '2026-03-10', narration: 'NEFT BHARAT TRADERS', amount: 1000},
    {id: 2, date: '2026-03-11', narration: 'NEFT 123', amount: 1000},
    {id: 3, date: '2026-03-12', narration: 'to paper', amount: -500},
    {id: 4, date: '2026-04-01', narration: 'late', amount: 700}, // before the invoice: no
    {id: 5, date: '2026-03-12', narration: 'x', amount: 1000, matched: true},
  ];
  assert.deepEqual(suggestMatches(txns, items), [
    {txnId: 1, itemId: 'b'},
    {txnId: 2, itemId: 'a'},
    {txnId: 3, itemId: 'c'},
  ]);
});
