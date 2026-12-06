// Pirento Black books check, shared by the browser and the black service: plain rules that find what an accountant
// would ask about in a year's books before anyone files or signs (a sale counted twice, a bill uploaded twice, tax that
// is not one GST rate, totals that do not add up, credit claimed on a bill without the seller's GSTIN, bank money no
// record explains). A CA's review and sign-off is our team's service; this list is not an audit.
import {rateOf} from './blackGst.js';

const tax = (b) => (b.cgst ?? 0) + (b.sgst ?? 0) + (b.igst ?? 0);
const name = (b) => b.number || b.party || 'A bill';

/**
 * invoices: [{number}], uploads: read sales and purchase bills [{kind, bill}], txns: bank lines [{amount, match}],
 * unread: files not read yet. Returns findings [{id, level: 'fix' | 'look', text, items?}], most serious first.
 */
export function bookCheck({invoices, uploads, txns, unread = 0}) {
  const out = [];
  const add = (id, level, text, items = []) => out.push({id, level, text, items: items.slice(0, 10)});

  const made = new Set(invoices.map((i) => i.number));
  const twice = uploads.filter((u) => u.kind === 'sale' && u.bill?.number && made.has(u.bill.number));
  if (twice.length)
    add(
      'double',
      'fix',
      'Sales copies with the number of an invoice made here are counted twice.',
      twice.map((u) => u.bill.number),
    );

  const seen = new Map();
  for (const u of uploads) {
    const key = [u.kind, u.bill?.number, u.bill?.party?.toLowerCase(), u.bill?.total].join('|');
    if (u.bill?.number) seen.set(key, [...(seen.get(key) ?? []), u]);
  }
  const dupes = [...seen.values()].filter((l) => l.length > 1).map((l) => name(l[0].bill));
  if (dupes.length) add('dupes', 'fix', 'The same bill is in your books more than once.', dupes);

  const bills = uploads.map((u) => ({...u.bill, kind: u.kind})).filter((b) => b.taxable > 0);
  const sums = bills.filter((b) => b.total && Math.abs(b.taxable + tax(b) - b.total) > 100);
  if (sums.length) add('sums', 'fix', 'Taxable value plus GST does not make the total on these bills.', sums.map(name));
  const rates = bills.filter((b) => tax(b) > 0 && rateOf(b) === null);
  if (rates.length)
    add('rates', 'fix', 'The GST on these bills is not one GST rate; check the figures read.', rates.map(name));
  const both = bills.filter((b) => b.igst > 0 && (b.cgst > 0 || b.sgst > 0));
  if (both.length) add('heads', 'fix', 'These bills charge IGST and CGST/SGST together.', both.map(name));
  const noGstin = bills.filter((b) => b.kind === 'purchase' && tax(b) > 0 && !b.gstin);
  if (noGstin.length)
    add(
      'itc',
      'look',
      'Purchase bills without the seller’s GSTIN: their GST cannot be claimed as input tax credit.',
      noGstin.map(name),
    );

  if (unread) add('unread', 'look', `${unread} file${unread === 1 ? ' is' : 's are'} not read yet, so not counted.`);
  // A line under an accounting head (rent, the owner's money …) is explained; only lines with neither are asked about.
  const loose = (sign) => txns.filter((t) => Math.sign(t.amount) === sign && !t.match?.id && !t.head);
  const inLoose = loose(1);
  const outLoose = loose(-1);
  if (inLoose.length)
    add(
      'bankIn',
      'look',
      `${inLoose.length} bank receipt${inLoose.length === 1 ? '' : 's'} match no invoice and have no head: unrecorded sales, loans or your own money?`,
    );
  if (outLoose.length)
    add(
      'bankOut',
      'look',
      `${outLoose.length} bank payment${outLoose.length === 1 ? '' : 's'} match no bill and have no head: missing purchase bills or expenses?`,
    );
  return out;
}
