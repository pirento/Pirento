// Pirento One's selling rules, shared by the browser and the orders service: what a member earns on, the rate for
// each line on a plan, how long a client stays theirs, the level bonus, TDS, and the PAN check.
import {walletSaleOf} from '../orders/invoice.js';

/**
 * What a member earns commission on: catalogue orders by product, and wallet sales by their WALLET_SALES key.
 * Pirento Capital is never here: commission for bringing borrowers may fall under RBI's digital lending rules.
 */
export const ONE_LINES = [
  {key: 'legal', name: 'Pirento Legal services', product: 'legal'},
  {key: 'legal-diy', name: 'Legal do-it-yourself documents', product: 'legal'},
  {key: 'black', name: 'Pirento Black filings', product: 'black'},
  {key: 'giftox', name: 'Giftox gifts', product: 'giftox'},
  {key: 'green', name: 'Green tree sponsorships', product: 'green'},
  {key: 'green-credits', name: 'Green carbon credits', product: 'green'},
  {key: 'ai', name: 'Pirento AI plans', product: 'ai'},
  {key: 'intern', name: 'Intern programme places', product: 'intern'},
  {key: 'vault', name: 'Pirento Vault plans', product: 'vault'},
  {key: 'bharat-id', name: 'Bharat ID for Business', product: 'bharat-id'},
  {key: 'one', name: 'Pirento One plans', product: 'one'},
];
export const NO_COMMISSION = ['capital'];

/** A client stays with the member whose link they opened first for this long. */
export const LOCK_DAYS = 365;
/** A wallet sale's commission waits this long, so a refund in the meantime pays none. */
export const SALE_HOLD_DAYS = 7;

export const oneLine = (key) => ONE_LINES.find((l) => l.key === key) ?? null;

/** A member's certificate number, from their public member code: P1A2B3C → PO-1A2B3C. */
export const oneCertNo = (code) => `PO-${String(code).slice(1)}`;

/** The member code a typed certificate number names (PO-1A2B3C, dash optional, any case), or null. */
export function parseOneCert(ref) {
  const m = /^PO-?([0-9A-F]{6})$/.exec(
    String(ref ?? '')
      .trim()
      .toUpperCase(),
  );
  return m ? `P${m[1]}` : null;
}

/** The line a wallet sale belongs to, from its ledger or invoice ref; null for what earns nothing. */
export function saleKeyOf(ref) {
  const r = String(ref ?? '');
  const key = r.startsWith('bid-') ? 'bharat-id' : walletSaleOf(r)?.key;
  return key && oneLine(key) ? key : null;
}

/** A plan's rate for one line: its own rate if admin set one, else the plan's default; never on Capital. */
export function rateOf(plan, key) {
  if (!plan || NO_COMMISSION.includes(key) || !oneLine(key)) return 0;
  const own = plan.rates?.[key];
  return typeof own === 'number' ? own : (plan.commissionPct ?? 0);
}

/** The level a member reached with last month's sales (paise): the highest whose minimum they passed. */
export const levelOf = (levels = [], sales = 0) =>
  [...levels].sort((a, b) => b.minSales - a.minSales).find((l) => sales >= l.minSales) ?? null;

/** Paise for `pct` percent of `amount` paise, rounded down. */
export const shareOf = (amount, pct) => Math.floor((amount * pct) / 100);

/**
 * TDS on a commission (section 194H) when finance switched it on: the rate with a PAN, a higher one without.
 * shortcut: deducted from the first rupee, not after the yearly threshold; check the rates with a CA before launch.
 */
export function tdsOf(gross, tds, hasPan) {
  if (!tds?.on) return 0;
  return shareOf(gross, hasPan ? tds.pct : tds.noPanPct);
}

/** A PAN as written on the card: five letters, four digits, a letter. */
export const panProblem = (pan) =>
  /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(pan ?? '')) ? '' : 'Write the PAN as on the card, e.g. ABCDE1234F';

/** A member's link to one page, carrying their code. */
export const oneLink = (origin, path, code) => `${origin}${path}${path.includes('?') ? '&' : '?'}ref=${code}`;
