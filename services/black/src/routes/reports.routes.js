// Pirento Black reports and imports: a financial year counted from a person's own books (GST out and in by month,
// sales less purchases, the bank, what clients owe by age, also as CSV), and sales or purchase registers brought in
// from billing software as CSV. Only their own records.
import {Router} from 'express';
import {z} from 'zod';
import {REGISTER_SOURCES, ageing, financialYear, fyMonths, parseRegisterCsv, yearReport} from '@pirento/shared';
import {badInput, indiaDay, validate} from '@pirento/shared/server';
import {openItems} from '../lib/books.js';
import {Invoice} from '../models/Invoice.js';
import {Txn} from '../models/Txn.js';
import {Upload} from '../models/Upload.js';

export const reportRoutes = Router();

const FY = /^\d{2}-\d{2}$/;

async function report(userId, fy) {
  const months = fyMonths(fy);
  const from = `${months[0]}-01`;
  const to = `${months[11]}-31`;
  const [invoices, uploads, bank, open] = await Promise.all([
    Invoice.find({userId, status: 'issued', date: {$gte: from, $lte: to}}, {date: 1, totals: 1}).lean(),
    Upload.find(
      {userId, kind: {$in: ['sale', 'purchase']}, status: 'read', 'bill.date': {$gte: from, $lte: to}},
      {kind: 1, bill: 1},
    ).lean(),
    Txn.find({userId, date: {$gte: from, $lte: to}}, {date: 1, amount: 1}).lean(),
    openItems(userId),
  ]);
  const items = [
    ...invoices.map((i) => ({side: 'out', date: i.date, ...i.totals})),
    ...uploads.map((u) => ({side: u.kind === 'sale' ? 'out' : 'in', ...u.bill})),
  ];
  return {
    ...yearReport(fy, items, bank),
    owed: ageing(
      open.filter((i) => i.side === 'in'),
      indiaDay(),
    ),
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
  res.json({data: await report(req.user.sub, fyOf(req.query))});
});

const rupees = (p) => (p / 100).toFixed(2);

reportRoutes.get('/books/reports.csv', async (req, res) => {
  const fy = fyOf(req.query);
  const r = await report(req.user.sub, fy);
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
  const lines = [head, ...r.months.map((m) => row(m.month, m)), row('Total', r.total)];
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
      (await Upload.find({userId: req.user.sub, kind}, {'bill.number': 1, 'bill.party': 1}).lean()).map((u) =>
        `${u.bill?.number}|${u.bill?.party}`.toLowerCase(),
      ),
    );
    const fresh = rows.filter((r) => !have.has(`${r.number}|${r.party}`.toLowerCase()));
    if (fresh.length)
      await Upload.insertMany(
        fresh.map((r) => ({
          userId: req.user.sub,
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
