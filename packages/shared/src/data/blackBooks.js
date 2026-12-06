// Pirento Black books, shared by the browser and the black service: a business's own GST invoices (lines priced
// before GST, the tax split CGST + SGST within the seller's state, IGST across states), bank statements read from CSV,
// and matching statement lines to invoices. Money is in paise throughout.
import {isGstin, stateOfGstin} from '../orders/invoice.js';

export const BOOKS = {
  maxLines: 30,
  maxClients: 2000,
  readsPerDay: 40, // files Pirento AI reads per person per India day
  matchDays: 120, // a receipt counts for an invoice dated up to this many days before it
  prefix: /^[A-Z0-9-]{1,8}$/,
};

export const UPLOAD_KINDS = {
  sale: 'Sales invoice (client copy)',
  purchase: 'Purchase bill',
  statement: 'Bank statement',
};

const money = (n) => Number.isInteger(n) && n >= 0 && n <= 1e13;

/** A line's problem, or null. `rate` is paise per unit before GST; `gst` a percentage. */
export function lineProblem(l) {
  if (!l || typeof l.desc !== 'string' || !l.desc.trim() || l.desc.length > 200) return 'Describe each line';
  if (l.hsn && !/^\d{4,8}$/.test(l.hsn)) return 'HSN or SAC is 4 to 8 digits';
  if (!(l.qty > 0 && l.qty <= 1e6)) return 'Quantity must be above 0';
  if (!money(l.rate)) return 'Give each line a rate';
  if (![0, 0.25, 3, 5, 12, 18, 28, 40].includes(l.gst)) return 'GST rate must be 0, 0.25, 3, 5, 12, 18, 28 or 40';
  return null;
}

/** Each line's taxable value and tax, and the invoice totals. Tax is rounded per line, as most software does. */
export function invoiceTotals(lines, sameState) {
  const t = {taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0};
  const out = lines.map((l) => {
    const taxable = Math.round(l.qty * l.rate);
    const tax = Math.round((taxable * l.gst) / 100);
    const cgst = sameState ? Math.floor(tax / 2) : 0;
    const row = {...l, taxable, cgst, sgst: sameState ? tax - cgst : 0, igst: sameState ? 0 : tax};
    for (const k of ['taxable', 'cgst', 'sgst', 'igst']) t[k] += row[k];
    return row;
  });
  t.total = t.taxable + t.cgst + t.sgst + t.igst;
  return {lines: out, totals: t};
}

/** The state an invoice's tax follows: the client's GSTIN, else the state given for them. */
export const clientState = (c) => stateOfGstin(c?.gstin)?.name ?? c?.state ?? null;

export function clientProblem(c) {
  if (!c?.name?.trim() || c.name.length > 120) return 'Give the client’s name';
  if (c.gstin && !isGstin(c.gstin)) return 'That GSTIN is not in the right form';
  if (!clientState(c)) return 'Give the client’s state, or their GSTIN';
  return null;
}

// ── Bank statements ──

/** Splits one CSV line, with quoted fields. */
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

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** DD/MM/YYYY, DD-MM-YY, DD Mon YYYY or YYYY-MM-DD as YYYY-MM-DD (Indian banks put the day first). */
export function statementDate(raw) {
  const s = String(raw ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.\- ]([A-Za-z]{3}|\d{1,2})[a-z]*[/.\- ](\d{2}|\d{4})$/);
  if (!m) return null;
  const month = /\d/.test(m[2]) ? Number(m[2]) : MONTHS.indexOf(m[2].toLowerCase()) + 1;
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const day = Number(m[1]);
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const paise = (raw) => {
  const s = String(raw ?? '')
    .replace(/[₹,\s]|Rs\.?|INR/gi, '')
    .replace(/\(([\d.]+)\)/, '-$1');
  if (!s || !/^-?\d+(\.\d{1,2})?(Cr|Dr)?$/i.test(s)) return null;
  const n = Math.round(parseFloat(s) * 100);
  return /dr$/i.test(s) ? -Math.abs(n) : n;
};

/**
 * A bank statement CSV as lines {date, narration, amount (+ in, − out), ref}. Finds the header row by its words:
 * date, narration/description/particulars, and either debit/withdrawal + credit/deposit columns or one amount column.
 * Returns {lines} or {error}.
 */
export function parseStatementCsv(text) {
  const rows = String(text ?? '')
    .split(/\r?\n/)
    .map(cells);
  const find = (row, words) => row.findIndex((c) => words.some((w) => c.toLowerCase().includes(w)));
  const head = rows.findIndex(
    (r) => find(r, ['date']) >= 0 && find(r, ['narration', 'description', 'particulars', 'remarks', 'details']) >= 0,
  );
  if (head < 0) return {error: 'No header row with a date and a narration column'};
  const h = rows[head];
  const col = {
    date: find(h, ['txn date', 'transaction date', 'value date', 'date']),
    text: find(h, ['narration', 'description', 'particulars', 'remarks', 'details']),
    debit: find(h, ['debit', 'withdrawal', 'dr amount']),
    credit: find(h, ['credit', 'deposit', 'cr amount']),
    amount: find(h, ['amount']),
    ref: find(h, ['ref', 'cheque', 'chq', 'utr']),
  };
  if (col.debit < 0 && col.credit < 0 && col.amount < 0) return {error: 'No debit, credit or amount column'};
  const lines = [];
  for (const r of rows.slice(head + 1)) {
    const date = statementDate(r[col.date]);
    if (!date) continue; // totals, opening balance and blank rows
    const out = col.debit >= 0 ? paise(r[col.debit]) : null;
    const inn = col.credit >= 0 ? paise(r[col.credit]) : null;
    const amount = out || inn ? (inn ?? 0) - Math.abs(out ?? 0) : paise(r[col.amount]);
    if (!amount) continue;
    lines.push({date, narration: (r[col.text] ?? '').slice(0, 300), amount, ref: (r[col.ref] ?? '').slice(0, 60)});
  }
  if (!lines.length) return {error: 'No dated lines with an amount were found'};
  return {lines: lines.slice(0, 5000)};
}

// ── Matching ──

const words = (s) =>
  String(s ?? '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !['pvt', 'ltd', 'private', 'limited', 'the', 'and', 'llp'].includes(w));

const daysBetween = (a, b) => (new Date(b) - new Date(a)) / 86_400_000;

/**
 * Suggests a match for each unmatched statement line: money in to a sales invoice, money out to a purchase bill, of
 * the same amount still open, dated on or up to `matchDays` before the line. When several fit, the one whose party
 * name shows in the narration wins, then the oldest. Each item is used once. Items: {id, side ('in'|'out'), date,
 * party, open (paise)}. Returns [{txnId, itemId}].
 */
export function suggestMatches(txns, items, matchDays = BOOKS.matchDays) {
  const used = new Set();
  const out = [];
  const sorted = [...items].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const t of txns) {
    if (t.matched) continue;
    const side = t.amount > 0 ? 'in' : 'out';
    const fits = sorted.filter((i) => {
      if (used.has(i.id) || i.side !== side || i.open !== Math.abs(t.amount)) return false;
      const d = daysBetween(i.date, t.date);
      return d >= 0 && d <= matchDays;
    });
    if (!fits.length) continue;
    const said = new Set(words(t.narration));
    const pick = fits.find((i) => words(i.party).some((w) => said.has(w))) ?? (fits.length === 1 ? fits[0] : null);
    if (!pick) continue; // the same amount twice and no name to tell them apart: left for the person
    used.add(pick.id);
    out.push({txnId: t.id, itemId: pick.id});
  }
  return out;
}
