// Pirento Black reports and imports: a financial year counted from a person's own books (GST out and in by month,
// sales less purchases, the bank, what clients owe by age, also as CSV), and sales or purchase registers brought in
// from billing software as CSV. Only their own records.
import {Router} from 'express';
import {z} from 'zod';
import {
  REGISTER_SOURCES,
  ageing,
  bookCheck,
  financialYear,
  fyMonths,
  gstDue,
  gstr1,
  gstr3b,
  parseRegisterCsv,
  profitAndLoss,
  yearReport,
} from '@pirento/shared';
import {badInput, indiaDay, validate} from '@pirento/shared/server';
import {openItems} from '../lib/books.js';
import {Business} from '../models/Business.js';
import {Invoice} from '../models/Invoice.js';
import {Txn} from '../models/Txn.js';
import {Upload} from '../models/Upload.js';

export const reportRoutes = Router();

const FY = /^\d{2}-\d{2}$/;

async function report(userId, fy) {
  const months = fyMonths(fy);
  const from = `${months[0]}-01`;
  const to = `${months[11]}-31`;
  const [invoices, uploads, bank, open, unread] = await Promise.all([
    Invoice.find({userId, status: 'issued', date: {$gte: from, $lte: to}}, {date: 1, totals: 1, number: 1}).lean(),
    Upload.find(
      {userId, kind: {$in: ['sale', 'purchase']}, status: 'read', 'bill.date': {$gte: from, $lte: to}},
      {kind: 1, bill: 1},
    ).lean(),
    Txn.find({userId, date: {$gte: from, $lte: to}}, {date: 1, amount: 1, match: 1, head: 1}).lean(),
    openItems(userId),
    Upload.countDocuments({userId, status: {$ne: 'read'}}),
  ]);
  const items = [
    ...invoices.map((i) => ({side: 'out', date: i.date, ...i.totals})),
    ...uploads.map((u) => ({side: u.kind === 'sale' ? 'out' : 'in', ...u.bill})),
  ];
  const year = yearReport(fy, items, bank);
  return {
    ...year,
    pl: profitAndLoss(
      year.total,
      bank.filter((t) => !t.match?.id),
    ),
    owed: ageing(
      open.filter((i) => i.side === 'in'),
      indiaDay(),
    ),
    check: bookCheck({invoices, uploads, txns: bank, unread}),
    counts: {
      invoices: invoices.length,
      sales: uploads.filter((u) => u.kind === 'sale').length,
      purchases: uploads.filter((u) => u.kind === 'purchase').length,
      bankLines: bank.length,
    },
  };
}

const fyOf = (q) => {
  const fy = q.fy ?? financialYear(new Date());
  if (!FY.test(fy)) throw badInput('Give the financial year as 26-27');
  return fy;
};

reportRoutes.get('/books/reports', async (req, res) => {
  res.json({data: await report(req.owner, fyOf(req.query))});
});

const rupees = (p) => (p / 100).toFixed(2);

reportRoutes.get('/books/reports.csv', async (req, res) => {
  const fy = fyOf(req.query);
  const r = await report(req.owner, fy);
  const head = [
    'Month',
    'Sales taxable',
    'Output CGST',
    'Output SGST',
    'Output IGST',
    'Purchases taxable',
    'Input CGST',
    'Input SGST',
    'Input IGST',
    'GST out less in',
    'Sales less purchases',
    'Bank in',
    'Bank out',
  ];
  const row = (label, m) => [
    label,
    ...['taxable', 'cgst', 'sgst', 'igst'].map((k) => rupees(m.out[k])),
    ...['taxable', 'cgst', 'sgst', 'igst'].map((k) => rupees(m.in[k])),
    rupees(m.gstNet),
    rupees(m.margin),
    rupees(m.bankIn),
    rupees(m.bankOut),
  ];
  const pl = r.pl;
  const lines = [
    head,
    ...r.months.map((m) => row(m.month, m)),
    row('Total', r.total),
    [],
    ['Profit and loss (figures to check)'],
    ['Sales before GST', rupees(pl.sales)],
    ['Purchases before GST', rupees(pl.purchases)],
    ['Gross profit', rupees(pl.gross)],
    ...pl.income.map((x) => [x.label, rupees(x.amount)]),
    ...pl.expenses.map((x) => [x.label, rupees(-x.amount)]),
    ['Net profit', rupees(pl.net)],
    ['Bank lines without a head', pl.loose.count],
  ];
  res.set({
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="pirento-black-${fy}.csv"`,
  });
  res.send(lines.map((l) => l.join(',')).join('\n'));
});

/**
 * A register exported from billing software: each row becomes a read sales copy or purchase bill (no file), for the
 * person to check like any other. A row already in the books (same side, number and party) is skipped.
 */
reportRoutes.post(
  '/books/import',
  validate(
    z.object({
      kind: z.enum(['sale', 'purchase']),
      source: z.enum(Object.keys(REGISTER_SOURCES)),
      csv: z.string().min(1).max(2_000_000),
    }),
  ),
  async (req, res) => {
    const {kind, source, csv} = req.body;
    const {rows, error} = parseRegisterCsv(csv);
    if (error) throw badInput(error);
    const have = new Set(
      (await Upload.find({userId: req.owner, kind}, {'bill.number': 1, 'bill.party': 1}).lean()).map((u) =>
        `${u.bill?.number}|${u.bill?.party}`.toLowerCase(),
      ),
    );
    const fresh = rows.filter((r) => !have.has(`${r.number}|${r.party}`.toLowerCase()));
    if (fresh.length)
      await Upload.insertMany(
        fresh.map((r) => ({
          userId: req.owner,
          kind,
          source,
          name: `${REGISTER_SOURCES[source]} · ${r.number}`,
          type: 'text/csv',
          status: 'read',
          bill: r,
        })),
      );
    res.json({data: {added: fresh.length, skipped: rows.length - fresh.length}});
  },
);

// ── GST returns ──

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** One month's GSTR-1 and GSTR-3B from the books, with what still needs the person's eye. */
export async function gstMonth(userId, month) {
  if (!MONTH.test(month ?? '')) throw badInput('Give the month as 2026-05');
  const [business, invoices, uploads] = await Promise.all([
    Business.findById(userId).lean(),
    Invoice.find(
      {userId, status: 'issued', date: {$regex: `^${month}`}},
      {number: 1, date: 1, client: 1, lines: 1, totals: 1},
    ).lean(),
    Upload.find(
      {userId, kind: {$in: ['sale', 'purchase']}, status: 'read', 'bill.date': {$regex: `^${month}`}},
      {kind: 1, bill: 1},
    ).lean(),
  ]);
  const sales = uploads.filter((u) => u.kind === 'sale').map((u) => u.bill);
  const r1 = gstr1({gstin: business?.gstin, month, invoices, sales});
  const year = yearReport(financialYear(new Date(`${month}-15T00:00:00Z`)), [
    ...invoices.map((i) => ({side: 'out', date: i.date, ...i.totals})),
    ...uploads.map((u) => ({side: u.kind === 'sale' ? 'out' : 'in', ...u.bill})),
  ]);
  return {
    month,
    gstin: business?.gstin ?? null,
    due: gstDue(month),
    gstr1: r1,
    gstr3b: gstr3b(year.months.find((m) => m.month === month)),
  };
}

reportRoutes.get('/books/gst', async (req, res) => {
  const g = await gstMonth(req.owner, req.query.month);
  res.json({data: {...g, gstr1: {summary: g.gstr1.summary, problems: g.gstr1.problems}}});
});

reportRoutes.get('/books/gst/gstr1.json', async (req, res) => {
  const g = await gstMonth(req.owner, req.query.month);
  res.set({
    'content-type': 'application/json',
    'content-disposition': `attachment; filename="GSTR1_${g.gstr1.json.fp}.json"`,
  });
  res.send(JSON.stringify(g.gstr1.json));
});
