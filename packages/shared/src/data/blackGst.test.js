// Pirento Black GST returns: GSTR-1 from invoices and sales copies, the GSTR-3B summary, and due dates.
import test from 'node:test';
import assert from 'node:assert/strict';
import {gstDue, gstr1, gstr3b, rateOf} from './blackGst.js';

const UP = '09ABCDE1234F1Z5'; // seller in Uttar Pradesh
const line = (gst, taxable, inter) => {
  const t = Math.round((taxable * gst) / 100);
  return inter ? {gst, taxable, cgst: 0, sgst: 0, igst: t} : {gst, taxable, cgst: t / 2, sgst: t / 2, igst: 0};
};

test('B2B goes by the buyer’s GSTIN with its rates; B2C small by place of supply and rate', () => {
  const invoices = [
    {
      number: 'AD/26-27/0001',
      date: '2026-05-02',
      client: {gstin: '27AAAAA1111A1Z5', state: 'Maharashtra'},
      lines: [line(18, 100_000, true), line(5, 20_000, true)],
      totals: {total: 139_000},
    },
    {
      number: 'AD/26-27/0002',
      date: '2026-05-03',
      client: {name: 'Walk-in', state: 'Uttar Pradesh'},
      lines: [line(18, 50_000, false)],
      totals: {total: 59_000},
    },
    {
      number: 'AD/26-27/0003',
      date: '2026-06-01',
      client: {gstin: '27AAAAA1111A1Z5'},
      lines: [line(18, 1, true)],
      totals: {total: 1},
    },
  ];
  const sales = [
    {number: 'T/1', date: '2026-05-09', party: 'Shop', taxable: 10_000, cgst: 900, sgst: 900, igst: 0, total: 11_800},
  ];
  const {json, summary, problems} = gstr1({gstin: UP, month: '2026-05', invoices, sales});
  assert.deepEqual(problems, []);
  assert.equal(json.fp, '052026');
  assert.equal(json.b2b.length, 1);
  const inv = json.b2b[0].inv[0];
  assert.equal(json.b2b[0].ctin, '27AAAAA1111A1Z5');
  assert.deepEqual([inv.idt, inv.pos, inv.val, inv.inv_typ], ['02-05-2026', '27', 1390, 'R']);
  assert.deepEqual(
    inv.itms.map((i) => [i.num, i.itm_det.rt, i.itm_det.txval, i.itm_det.iamt]),
    [
      [1801, 18, 1000, 180],
      [501, 5, 200, 10],
    ],
  );
  assert.equal(json.b2cs.length, 1); // the walk-in invoice and the sales copy share UP at 18%
  assert.deepEqual(json.b2cs[0], {
    sply_ty: 'INTRA',
    pos: '09',
    typ: 'OE',
    rt: 18,
    txval: 600,
    iamt: 0,
    camt: 54,
    samt: 54,
    csamt: 0,
  });
  assert.deepEqual(summary.b2b, {count: 1, taxable: 120_000, tax: 19_000});
  assert.equal(summary.b2cs.count, 2);
});

test('what needs a person: no GSTIN, wrong tax head, an unclear rate, B2C large', () => {
  const {problems} = gstr1({
    gstin: UP,
    month: '2026-05',
    invoices: [
      {
        number: 'X1',
        date: '2026-05-01',
        client: {gstin: '27AAAAA1111A1Z5'},
        lines: [line(18, 1000, false)],
        totals: {total: 1180},
      },
      {
        number: 'X2',
        date: '2026-05-01',
        client: {state: 'Delhi'},
        lines: [line(18, 2_00_000_00, true)],
        totals: {total: 2_36_000_00},
      },
    ],
    sales: [{number: 'S9', date: '2026-05-04', taxable: 1000, cgst: 77, sgst: 77, igst: 0, total: 1154}],
  });
  assert.equal(problems.length, 3);
  assert.match(problems[0], /X1: an inter-state sale should carry IGST/);
  assert.match(problems[1], /X2: .*B2C \(large\)/);
  assert.match(problems[2], /S9: its tax does not match/);
  assert.match(gstr1({gstin: '', month: '2026-05', invoices: [], sales: []}).problems[0], /Add your GSTIN/);
});

test('rates, due dates and the GSTR-3B summary', () => {
  assert.equal(rateOf({taxable: 1000, cgst: 90, sgst: 90}), 18);
  assert.equal(rateOf({taxable: 1000, igst: 400}), 40);
  assert.equal(rateOf({taxable: 0}), null);
  assert.deepEqual(gstDue('2026-12'), {gstr1: '2027-01-11', gstr3b: '2027-01-20'});
  const s = gstr3b({
    out: {taxable: 1000, cgst: 90, sgst: 90, igst: 50},
    in: {taxable: 400, cgst: 36, sgst: 36, igst: 0},
  });
  assert.deepEqual(s.net, {igst: 50, cgst: 54, sgst: 54});
  assert.equal(s.outward.taxable, 1000);
});
