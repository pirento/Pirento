// Which returns a professional's client owes now and by when, for the tracker on Black → Clients: the latest GSTR-1
// and GSTR-3B (monthly, or the quarter under QRMP) and last year's income tax return, from the client card's services,
// kind and GST frequency. Dates as notified; DUE_CHECKED says when they were last read, again after every Budget
// and every GST notification that moves them.
export const DUE_CHECKED = '2026-12-06';

const IST = 330 * 60_000;
const pad = (n) => String(n).padStart(2, '0');
const month = (y, m) => `${y}-${pad(m)}`; // m 1–12

/** The India date (YYYY-MM-DD) of `now`. */
export const indiaDate = (now = new Date()) => new Date(now.getTime() + IST).toISOString().slice(0, 10);

// Income tax returns for a year are due in the next: 31 July (ITR-1/ITR-2), 31 August for business and profession
// without an audit (Finance Act 2026), 31 October with an audit (and always for a company).
function itrDue(client, endYear) {
  if (client.type === 'company' || client.audit) return `${endYear}-10-31`;
  if (['individual', 'huf'].includes(client.type ?? 'individual')) return `${endYear}-07-31`;
  return `${endYear}-08-31`;
}

/**
 * The returns due for one client card at `now`: [{kind, period, due, note?}]. `period` is the month ('2026-11'; the
 * quarter's last month under QRMP, as GSTN names it) or the financial year ('25-26'), the same as a Filing's.
 */
export function returnsDue(client, now = new Date()) {
  const [y, m] = indiaDate(now).split('-').map(Number);
  const out = [];
  const gst = client.services?.includes('gst') && client.gstFrequency && client.gstFrequency !== 'none';
  if (gst && client.gstFrequency === 'qrmp') {
    // The quarter that ended last: Apr–Jun, Jul–Sep, Oct–Dec, Jan–Mar; its returns fall due the month after.
    const end = m <= 3 ? 12 : Math.floor((m - 1) / 3) * 3;
    const endY = m <= 3 ? y - 1 : y;
    const dueY = end === 12 ? endY + 1 : endY;
    const dueM = end === 12 ? 1 : end + 1;
    out.push({kind: 'gstr1', period: month(endY, end), due: `${month(dueY, dueM)}-13`});
    out.push({kind: 'gstr3b', period: month(endY, end), due: `${month(dueY, dueM)}-22`, note: '22nd or 24th by state'});
  } else if (gst) {
    const period = m === 1 ? month(y - 1, 12) : month(y, m - 1);
    out.push({kind: 'gstr1', period, due: `${month(y, m)}-11`});
    out.push({kind: 'gstr3b', period, due: `${month(y, m)}-20`});
  }
  if (client.services?.includes('itr')) {
    const start = m >= 4 ? y - 1 : y - 2; // the last financial year that has ended
    out.push({
      kind: 'itr',
      period: `${String(start).slice(2)}-${String(start + 1).slice(2)}`,
      due: itrDue(client, start + 1),
    });
  }
  return out;
}

/** Where a due return stands from the books' filings [{kind, period, status}]: filed, started or todo; late or not. */
export function dueStatus(item, filings, now = new Date()) {
  const f = filings.find((x) => x.kind === item.kind && x.period === item.period && x.status !== 'failed');
  const state = !f ? 'todo' : f.status === 'filed' ? 'filed' : 'started';
  return {...item, state, late: state !== 'filed' && indiaDate(now) > item.due, ack: f?.ack};
}
