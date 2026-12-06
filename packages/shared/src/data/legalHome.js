// Pirento Legal's home page facts: business types side by side, the compliance calendar, and how to reach the
// team. General rules of Indian law as the page states them; the page says a CA or lawyer confirms each case.

/** The office: hours the team answers (as the WhatsApp bot says) and the WhatsApp number (WHATSAPP_NUMBER). */
export const OFFICE = {
  hours: '10 am to 7 pm, Monday to Saturday',
  whatsapp: '919988556861',
  whatsappShown: '+91 99885 56861',
};

/** When the facts on the Legal home page were last checked; change it whenever LEGAL_ENTITY_TYPES or DUE_DATES change. */
export const LEGAL_HOME_CHECKED = '2026-12-06';

/**
 * Business types for "Which registration is right for you?". Price and time come from the catalogue by slug;
 * these rows are the general rules (Companies Act 2013, LLP Act 2008, Partnership Act 1932).
 */
export const LEGAL_ENTITY_TYPES = [
  {
    slug: 'private-limited-company',
    name: 'Private Limited',
    owners: 'At least 2 directors and 2 shareholders',
    liability: 'Limited to what each owner put in',
    entity: 'Yes, the company is its own legal person',
    filings: 'Yearly ROC returns and an audit',
  },
  {
    slug: 'llp-registration',
    name: 'LLP',
    owners: 'At least 2 designated partners',
    liability: 'Limited to what each partner agreed to put in',
    entity: 'Yes',
    filings: 'Form 8 and Form 11 every year; audit above set limits',
  },
  {
    slug: 'opc',
    name: 'One Person Company',
    owners: 'One person, with a nominee',
    liability: 'Limited',
    entity: 'Yes',
    filings: 'Yearly ROC returns and an audit',
  },
  {
    slug: 'partnership-firm',
    name: 'Partnership Firm',
    owners: 'At least 2 partners',
    liability: 'Unlimited: partners answer for the firm’s debts',
    entity: 'No',
    filings: 'Income tax return; no ROC filings',
  },
  {
    slug: 'sole-proprietorship',
    name: 'Sole Proprietorship',
    owners: 'One person',
    liability: 'Unlimited: you are the business',
    entity: 'No',
    filings: 'Your own income tax return; no ROC filings',
  },
];

/**
 * Statutory due dates. `day` repeats every month; `month` + `day` once a year (month 1 = January).
 * Each names the catalogue service that does the work.
 */
export const DUE_DATES = [
  {day: 7, what: 'TDS and TCS deducted last month paid to the government', slug: 'tds-filing'},
  {day: 11, what: 'GSTR-1 for monthly GST filers', slug: 'gst-filing'},
  {day: 15, what: 'PF and ESI for last month’s salaries', slug: 'pf'},
  {day: 20, what: 'GSTR-3B and GST paid for monthly filers', slug: 'gst-filing'},
  {month: 6, day: 15, what: 'First instalment of advance tax', slug: 'itr-filing'},
  {month: 7, day: 31, what: 'Income tax returns on ITR-1 and ITR-2; TDS return for April to June', slug: 'itr-filing'},
  {month: 8, day: 31, what: 'Income tax returns of business and profession without an audit', slug: 'itr-filing'},
  {month: 5, day: 30, what: 'LLP annual return (Form 11)', slug: 'llp-filing'},
  {month: 9, day: 30, what: 'Company AGM held; tax audit report', slug: 'annual-compliance'},
  {month: 10, day: 30, what: 'LLP accounts and solvency (Form 8)', slug: 'llp-filing'},
  {month: 10, day: 31, what: 'Income tax returns of businesses under audit', slug: 'itr-filing'},
  {month: 12, day: 31, what: 'GST annual return (GSTR-9)', slug: 'gst-filing'},
  {month: 3, day: 15, what: 'Last instalment of advance tax', slug: 'itr-filing'},
];

const IST = 330 * 60_000;

/** The due dates in the next `days` days from `now` (India time), soonest first, each with its date (YYYY-MM-DD). */
export function upcomingDueDates(now = new Date(), days = 60) {
  const today = new Date(new Date(now.getTime() + IST).toISOString().slice(0, 10));
  const end = today.getTime() + days * 86_400_000;
  const out = [];
  for (let m = 0; m < Math.ceil(days / 28) + 1; m++) {
    const y = today.getUTCFullYear();
    const month = today.getUTCMonth() + m; // Date.UTC rolls a month past December into next year
    for (const d of DUE_DATES) {
      if (d.month && d.month - 1 !== new Date(Date.UTC(y, month, 1)).getUTCMonth()) continue;
      const at = Date.UTC(y, month, d.day);
      if (at >= today.getTime() && at <= end) out.push({...d, date: new Date(at).toISOString().slice(0, 10)});
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
