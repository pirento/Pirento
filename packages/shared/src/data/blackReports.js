// Pirento Black reports and imports, shared by the browser and the black service: a sales or purchase register
// exported from billing software (Tally, Zoho Books, Vyapar, Busy …) read from CSV, and the figures counted from a
// person's books for a financial year: GST out and in by month, sales less purchases, money in and out of the bank,
// and what clients still owe by age. Money is in paise. These are figures to check, never a filed return.
import {statementDate} from './blackBooks.js';

export const REGISTER_SOURCES = {
  tally: 'Tally',
  zoho: 'Zoho Books',
  vyapar: 'Vyapar',
  busy: 'Busy',
  other: 'Other software',
};
export const REGISTER_MAX_ROWS = 2000;

function cells(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') ((cur += '"'), i++);
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') (out.push(cur.trim()), (cur = ''));
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const paise = (raw) => {
  const s = String(raw ?? '').replace(/[₹,\s]|Rs\.?|INR/gi, '');
  if (!s) return 0;
  return /^-?\d+(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : null;
};

// Column names as the common billing programs export them; the first word list that matches a header wins.
const COLUMNS = {
  date: ['invoice date', 'voucher date', 'bill date', 'date'],
  number: ['invoice no', 'invoice number', 'voucher no', 'bill no', 'inv no', 'voucher number', 'number'],
  party: ['party name', 'customer name', 'supplier name', 'particulars', 'party', 'customer', 'supplier', 'name'],
  gstin: ['gstin'],
  taxable: ['taxable'],
  igst: ['igst', 'integrated'],
  cgst: ['cgst', 'central'],
  sgst: ['sgst', 'utgst', 'state/ut tax', 'state tax'],
  total: ['invoice value', 'invoice amount', 'grand total', 'total amount', 'total'],
};

/**
 * A sales or purchase register CSV as rows {date, number, party, gstin, taxable, cgst, sgst, igst, total}. Finds the
 * header by its words (a date, a number and a taxable value at least); skips totals and blank rows. Returns {rows} or
 * {error}.
 */
export function parseRegisterCsv(text) {
  const rows = String(text ?? '')
    .split(/\r?\n/)
    .map(cells);
  const col = (row, words) => {
    for (const w of words) {
      const i = row.findIndex((c) => c.toLowerCase().includes(w));
      if (i >= 0) return i;
    }
    return -1;
  };
  const head = rows.findIndex((r) => col(r, COLUMNS.date) >= 0 && col(r, COLUMNS.taxable) >= 0);
  if (head < 0) return {error: 'No header row with a date and a taxable value column'};
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, words]) => [k, col(rows[head], words)]));
  if (at.number < 0) return {error: 'No invoice or voucher number column'};
  const out = [];
  for (const r of rows.slice(head + 1)) {
    const date = statementDate(r[at.date]);
    const number = (r[at.number] ?? '').slice(0, 40);
    if (!date || !number) continue;
    const money = Object.fromEntries(
      ['taxable', 'cgst', 'sgst', 'igst', 'total'].map((k) => [k, at[k] >= 0 ? paise(r[at[k]]) : 0]),
    );
    if (Object.values(money).some((v) => v === null)) continue;
    if (!money.total) money.total = money.taxable + money.cgst + money.sgst + money.igst;
    out.push({
      date,
      number,
      party: (r[at.party] ?? '').slice(0, 160),
      gstin: (at.gstin >= 0 ? (r[at.gstin] ?? '') : '').toUpperCase().slice(0, 15),
      ...money,
    });
  }
  if (!out.length) return {error: 'No dated rows with an invoice number were found'};
  return {rows: out.slice(0, REGISTER_MAX_ROWS)};
}

/** The twelve months of a financial year such as '26-27', April to March, as YYYY-MM. */
export function fyMonths(fy) {
  const start = 2000 + Number(String(fy).slice(0, 2));
  return Array.from({length: 12}, (_, i) => {
    const m = (3 + i) % 12;
    return `${start + (i >= 9 ? 1 : 0)}-${String(m + 1).padStart(2, '0')}`;
  });
}

const TAX = ['taxable', 'cgst', 'sgst', 'igst'];
const zero = () => ({taxable: 0, cgst: 0, sgst: 0, igst: 0});

/**
 * The year by month from the books. Items: {side: 'out' (a sale) | 'in' (a purchase), date, taxable, cgst, sgst,
 * igst}; bank: statement lines {date, amount}. Each month gives sales and purchases with their tax, GST out less GST
 * in (before the set-off order and any credit carried forward, which the return works out), sales less purchases,
 * and money into and out of the bank.
 */
export function yearReport(fy, items, bank = []) {
  const months = fyMonths(fy).map((month) => ({month, out: zero(), in: zero(), bankIn: 0, bankOut: 0}));
  const of = (date) => months.find((m) => String(date).startsWith(m.month));
  for (const it of items) {
    const m = of(it.date);
    if (!m) continue;
    for (const k of TAX) m[it.side][k] += it[k] ?? 0;
  }
  for (const l of bank) {
    const m = of(l.date);
    if (m) l.amount > 0 ? (m.bankIn += l.amount) : (m.bankOut -= l.amount);
  }
  const tax = (x) => x.cgst + x.sgst + x.igst;
  for (const m of months) {
    m.gstNet = tax(m.out) - tax(m.in);
    m.margin = m.out.taxable - m.in.taxable;
  }
  const total = months.reduce(
    (t, m) => {
      for (const k of TAX) ((t.out[k] += m.out[k]), (t.in[k] += m.in[k]));
      t.bankIn += m.bankIn;
      t.bankOut += m.bankOut;
      t.gstNet += m.gstNet;
      t.margin += m.margin;
      return t;
    },
    {out: zero(), in: zero(), bankIn: 0, bankOut: 0, gstNet: 0, margin: 0},
  );
  return {fy, months, total};
}

export const AGE_BUCKETS = [
  {id: 'd30', label: 'Up to 30 days', upTo: 30},
  {id: 'd60', label: '31 to 60 days', upTo: 60},
  {id: 'd90', label: '61 to 90 days', upTo: 90},
  {id: 'older', label: 'Over 90 days', upTo: Infinity},
];

/** What clients still owe, by how old the invoice is on `today` (YYYY-MM-DD). Items: {date, party, open}. */
export function ageing(items, today) {
  const out = Object.fromEntries(AGE_BUCKETS.map((b) => [b.id, 0]));
  const byParty = {};
  for (const it of items) {
    if (!(it.open > 0)) continue;
    const days = Math.max(0, Math.round((new Date(today) - new Date(it.date)) / 86_400_000));
    const b = AGE_BUCKETS.find((x) => days <= x.upTo);
    out[b.id] += it.open;
    byParty[it.party || '—'] = (byParty[it.party || '—'] ?? 0) + it.open;
  }
  const parties = Object.entries(byParty)
    .map(([party, open]) => ({party, open}))
    .sort((a, b) => b.open - a.open)
    .slice(0, 20);
  return {buckets: out, parties};
}
