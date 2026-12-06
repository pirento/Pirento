// Pirento Black GST returns from a person's own books, shared by the browser and the black service: a month's GSTR-1
// (outward supplies: B2B by the buyer's GSTIN, B2C small by place of supply and rate) as the JSON the GST portal's
// offline tool takes, the GSTR-3B summary (3.1(a) outward tax, 4(A)(5) input tax credit), what still needs a person's
// eye, and the due dates. Money is in paise here; the JSON is in rupees. Filing itself happens on the GST portal (or by
// our team); straight filing through a GST Suvidha Provider is Expected.
import {gstState, stateOfGstin} from '../orders/invoice.js';

export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28, 40];

const rupees = (p) => Math.round(p) / 100;
const dmy = (iso) => iso.split('-').reverse().join('-');
const tax = (x) => (x.cgst ?? 0) + (x.sgst ?? 0) + (x.igst ?? 0);

/** The GST rate a bill's own figures show (its tax over its taxable value), when it is one of the rates. */
export function rateOf(bill) {
  if (!(bill.taxable > 0)) return null;
  const pct = (tax(bill) / bill.taxable) * 100;
  return GST_RATES.find((r) => Math.abs(r - pct) < 0.1) ?? null;
}

/** GSTR-1 and GSTR-3B are due on the 11th and the 20th of the next month for a monthly filer. */
export function gstDue(month) {
  const [y, m] = month.split('-').map(Number);
  const next = `${m === 12 ? y + 1 : y}-${String((m % 12) + 1).padStart(2, '0')}`;
  return {gstr1: `${next}-11`, gstr3b: `${next}-20`};
}

/**
 * One month's GSTR-1 from the books. `gstin`: the seller's; `invoices`: invoices made on Pirento ({number, date,
 * client: {gstin, state, name}, lines: [{gst, taxable, cgst, sgst, igst}], totals}); `sales`: sales copies uploaded or
 * imported ({number, date, party, gstin, taxable, cgst, sgst, igst, total}). Returns {json, summary, problems}.
 */
export function gstr1({gstin, month, invoices, sales}) {
  const problems = [];
  const home = stateOfGstin(gstin);
  if (!home) problems.push('Add your GSTIN to your business details under Invoices.');
  const b2b = new Map();
  const b2cs = new Map();
  const summary = {b2b: {count: 0, taxable: 0, tax: 0}, b2cs: {count: 0, taxable: 0, tax: 0}};
  const item = (rate, x) => ({
    num: Math.round(rate * 100) + 1,
    itm_det: {
      txval: rupees(x.taxable),
      rt: rate,
      iamt: rupees(x.igst ?? 0),
      camt: rupees(x.cgst ?? 0),
      samt: rupees(x.sgst ?? 0),
      csamt: 0,
    },
  });
  const add = ({number, date, buyerGstin, pos, total, rows}) => {
    if (!pos) return problems.push(`${number}: no place of supply; give the client’s state or GSTIN.`);
    const inter = home && pos !== home.code;
    const igst = rows.some((r) => r.igst > 0);
    const taxable = rows.reduce((n, r) => n + r.taxable, 0);
    const t = rows.reduce((n, r) => n + tax(r), 0);
    if (home && t > 0 && inter !== igst)
      problems.push(
        `${number}: ${inter ? 'an inter-state sale should carry IGST' : 'a sale within your state should carry CGST and SGST'}.`,
      );
    if (buyerGstin) {
      if (buyerGstin === gstin) return problems.push(`${number}: the buyer’s GSTIN is your own.`);
      const list = b2b.get(buyerGstin) ?? [];
      list.push({
        inum: number,
        idt: dmy(date),
        val: rupees(total),
        pos,
        rchrg: 'N',
        inv_typ: 'R',
        itms: rows.map((r) => item(r.rate, r)),
      });
      b2b.set(buyerGstin, list);
      summary.b2b.count += 1;
      summary.b2b.taxable += taxable;
      summary.b2b.tax += t;
      return;
    }
    // An inter-state sale to a buyer without GSTIN over ₹1,00,000 goes in B2C large, which is left to the portal.
    if (inter && total > 1_00_000_00)
      return problems.push(
        `${number}: an inter-state sale over ₹1,00,000 to a buyer without GSTIN goes in B2C (large); enter it on the portal.`,
      );
    for (const r of rows) {
      const key = `${pos}|${r.rate}`;
      const row = b2cs.get(key) ?? {
        sply_ty: inter ? 'INTER' : 'INTRA',
        pos,
        typ: 'OE',
        rt: r.rate,
        taxable: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
      };
      for (const k of ['taxable', 'cgst', 'sgst', 'igst']) row[k] += r[k] ?? 0;
      b2cs.set(key, row);
    }
    summary.b2cs.count += 1;
    summary.b2cs.taxable += taxable;
    summary.b2cs.tax += t;
  };

  for (const inv of invoices.filter((i) => i.date?.startsWith(month))) {
    const byRate = new Map();
    for (const l of inv.lines) {
      const r = byRate.get(l.gst) ?? {rate: l.gst, taxable: 0, cgst: 0, sgst: 0, igst: 0};
      for (const k of ['taxable', 'cgst', 'sgst', 'igst']) r[k] += l[k] ?? 0;
      byRate.set(l.gst, r);
    }
    add({
      number: inv.number,
      date: inv.date,
      buyerGstin: inv.client?.gstin || null,
      pos: (stateOfGstin(inv.client?.gstin) ?? gstState(inv.client?.state))?.code,
      total: inv.totals.total,
      rows: [...byRate.values()],
    });
  }
  for (const s of sales.filter((x) => x.date?.startsWith(month))) {
    const rate = rateOf(s);
    if (rate === null) {
      problems.push(`${s.number || s.party}: its tax does not match one GST rate; check the figures read from it.`);
      continue;
    }
    add({
      number: s.number || s.party,
      date: s.date,
      buyerGstin: s.gstin || null,
      // Without the buyer's GSTIN the place of supply is taken as your own state unless the bill charged IGST.
      pos: stateOfGstin(s.gstin)?.code ?? (s.igst > 0 ? null : home?.code),
      total: s.total,
      rows: [{rate, taxable: s.taxable, cgst: s.cgst, sgst: s.sgst, igst: s.igst}],
    });
  }

  const [y, m] = month.split('-');
  const json = {
    gstin: gstin ?? '',
    fp: `${m}${y}`,
    b2b: [...b2b].map(([ctin, inv]) => ({ctin, inv})),
    b2cs: [...b2cs.values()].map(({taxable, cgst, sgst, igst, ...r}) => ({
      ...r,
      txval: rupees(taxable),
      iamt: rupees(igst),
      camt: rupees(cgst),
      samt: rupees(sgst),
      csamt: 0,
    })),
  };
  return {json, summary, problems};
}

/** The GSTR-3B summary of a month from yearReport's row: outward tax, input tax credit, and out less in by head. */
export function gstr3b(row) {
  const heads = ['igst', 'cgst', 'sgst'];
  return {
    outward: {taxable: row.out.taxable, ...Object.fromEntries(heads.map((h) => [h, row.out[h]]))},
    itc: Object.fromEntries(heads.map((h) => [h, row.in[h]])),
    net: Object.fromEntries(heads.map((h) => [h, row.out[h] - row.in[h]])),
  };
}

/** GSTR-3B in the layout of GSTN's return API: 3.1(a) outward supplies and 4(A)(5) all other ITC (rupees). */
export function gstr3bJson({gstin, month, g3b}) {
  const r = (p) => Math.round(p) / 100;
  const heads = (x) => ({iamt: r(x.igst), camt: r(x.cgst), samt: r(x.sgst), csamt: 0});
  return {
    gstin,
    ret_period: `${month.slice(5)}${month.slice(0, 4)}`,
    sup_details: {osup_det: {txval: r(g3b.outward.taxable), ...heads(g3b.outward)}},
    itc_elg: {itc_avl: [{ty: 'OTH', ...heads(g3b.itc)}], itc_net: heads(g3b.itc)},
  };
}
