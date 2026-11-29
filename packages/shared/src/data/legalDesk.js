// Pirento Legal's desk, shared by the orders service and the web app: which services are consultations, a quote's
// milestones, when renewal and hearing reminders go, and the do-it-yourself documents (their fields and words).
import {LEGAL_CATALOGUE, legalServiceSlug} from './legalCatalogue.js';

/** The catalogue area whose services are calls with an expert, booked into a time slot. */
export const CONSULTATION_AREA = 'Consultation & Support';
export const CONSULTATION_SLUGS = (LEGAL_CATALOGUE.find((a) => a.title === CONSULTATION_AREA)?.services ?? []).map(
  (name) => legalServiceSlug(name),
);
export const isConsultation = (slug) => CONSULTATION_SLUGS.includes(slug);

/** A quote is paid in 1 to 6 parts, each with a title and at least ₹1 (amounts in rupees from the form). */
export function milestonesProblem(parts) {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 6) return 'A quote has 1 to 6 parts';
  for (const [i, p] of parts.entries()) {
    if (!String(p?.title ?? '').trim()) return `Part ${i + 1} needs a title`;
    if (!(Number(p?.amountRupees) >= 1) || Number(p.amountRupees) > 10_000_000) return `Part ${i + 1} needs an amount`;
  }
  return '';
}

const DAY = 86_400_000;
/** Days before a renewal the customer is reminded, and before a hearing. */
export const RENEW_REMIND_DAYS = [60, 30, 7];
export const HEARING_REMIND_DAYS = [3, 1];

/** The reminder due now for a date (the smallest window it is inside), or null. */
export function reminderDue(at, days, now = new Date()) {
  const left = (new Date(at) - now) / DAY;
  if (left <= 0) return null;
  const inside = days.filter((d) => left <= d);
  return inside.length ? Math.min(...inside) : null;
}

/**
 * Documents a person makes themselves: they fill the fields, pay, and every party signs with Aadhaar eSign on Digio
 * (on an e-stamp when one is set up). `parties` are the signers, each with a name and mobile field. A lawyer does
 * not check them; the page says so, and points to the reviewed services for anything unusual.
 */
export const DIY_TEMPLATES = [
  {
    id: 'rent-agreement',
    title: 'Rent agreement (11 months)',
    price: 49900, // paise
    summary: 'A residential rent agreement for 11 months between an owner and a tenant.',
    parties: [
      {role: 'Owner', name: 'ownerName', mobile: 'ownerMobile'},
      {role: 'Tenant', name: 'tenantName', mobile: 'tenantMobile'},
    ],
    fields: [
      {id: 'ownerName', label: 'Owner’s full name'},
      {id: 'ownerMobile', label: 'Owner’s mobile (for eSign)', mobile: true},
      {id: 'tenantName', label: 'Tenant’s full name'},
      {id: 'tenantMobile', label: 'Tenant’s mobile (for eSign)', mobile: true},
      {id: 'address', label: 'Address of the property', long: true},
      {id: 'state', label: 'State'},
      {id: 'startDate', label: 'Starts on', date: true},
      {id: 'rent', label: 'Monthly rent (₹)', number: true},
      {id: 'deposit', label: 'Security deposit (₹)', number: true},
      {id: 'noticeMonths', label: 'Notice period (months)', number: true},
    ],
    lines: (v) => [
      'RENT AGREEMENT',
      '',
      `This agreement is made on ${v.startDate} between ${v.ownerName} (the Owner) and ${v.tenantName} (the Tenant).`,
      `The Owner lets the property at ${v.address}, ${v.state}, to the Tenant for 11 months from ${v.startDate}.`,
      `1. Rent: Rs ${v.rent} a month, paid by the 5th of each month.`,
      `2. Security deposit: Rs ${v.deposit}, returned at the end, less any unpaid rent or damage beyond fair wear.`,
      `3. Either side may end this agreement with ${v.noticeMonths} month(s) written notice.`,
      '4. The Tenant uses the property only to live in, keeps it in good order and does not sublet it.',
      '5. The Tenant pays electricity and water used; the Owner pays property tax.',
      '6. The agreement may be renewed by both sides in writing.',
      '',
      'Signed by both parties with Aadhaar eSign.',
    ],
  },
  {
    id: 'affidavit',
    title: 'General affidavit',
    price: 29900,
    summary: 'A sworn statement of facts by one person, for name, address or other declarations.',
    parties: [{role: 'Deponent', name: 'name', mobile: 'mobile'}],
    fields: [
      {id: 'name', label: 'Your full name'},
      {id: 'mobile', label: 'Your mobile (for eSign)', mobile: true},
      {id: 'parent', label: 'Father’s or mother’s name'},
      {id: 'age', label: 'Age', number: true},
      {id: 'address', label: 'Your address', long: true},
      {id: 'statement', label: 'What you declare', long: true},
    ],
    lines: (v) => [
      'AFFIDAVIT',
      '',
      `I, ${v.name}, child of ${v.parent}, aged ${v.age}, living at ${v.address}, solemnly declare:`,
      `1. ${v.statement}`,
      '2. What is stated above is true to my knowledge and belief, and nothing material has been hidden.',
      '',
      'Signed by the deponent with Aadhaar eSign.',
    ],
  },
];
export const diyTemplate = (id) => DIY_TEMPLATES.find((t) => t.id === id) ?? null;

/** Cleaned values, or the first problem as a sentence. */
export function diyValues(template, input = {}) {
  const v = {};
  for (const f of template.fields) {
    const raw = String(input[f.id] ?? '').trim();
    if (!raw) return {error: `${f.label} is needed`};
    if (raw.length > (f.long ? 600 : 120)) return {error: `${f.label} is too long`};
    if (f.mobile && !/^[6-9]\d{9}$/.test(raw)) return {error: `${f.label}: enter a 10-digit mobile`};
    if (f.number && !(Number(raw) >= 0)) return {error: `${f.label}: enter a number`};
    if (f.date && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return {error: `${f.label}: pick a date`};
    v[f.id] = raw;
  }
  return {values: v};
}
