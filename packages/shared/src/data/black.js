// Pirento Black's self-serve tools, shared by the browser and the black service: the documents a person makes with
// Pirento AI (each laid out in a fixed format, blackFormats.js), the preview's cut words, the verification code every
// finished paper carries, and the small checks the books, GST and ITR parts share.

import {witnessSigners} from './blackFormats.js';

// ── Documents ──
// `fields` are the questions always asked first; Pirento AI asks the rest from what the person says. `parties` are
// who signs with Aadhaar eSign (their name and mobile field ids). `stamp`: usually made on stamp paper, so an e-stamp
// of the state's value is attached (admin sets the values; Pirento never guesses a duty).
const who = (p, label) => [
  {id: `${p}Name`, label: `${label}’s full name (as on PAN)`},
  {id: `${p}Mobile`, label: `${label}’s mobile (for Aadhaar eSign)`, mobile: true},
];
const ADDRESS = {id: 'address', label: 'Address of the property or premises', long: true};
const STATE = {id: 'state', label: 'State', state: true};

export const BLACK_DOCS = [
  {
    id: 'rent-agreement',
    format: 'agreement',
    title: 'Rent agreement (11 months)',
    category: 'Property',
    keywords: 'rent lease tenant owner house flat kirayanama',
    stamp: true,
    parties: [
      {role: 'Owner', p: 'owner'},
      {role: 'Tenant', p: 'tenant'},
    ],
    fields: [
      ...who('owner', 'Owner'),
      ...who('tenant', 'Tenant'),
      ADDRESS,
      STATE,
      {id: 'rent', label: 'Monthly rent (₹)', number: true},
    ],
  },
  {
    id: 'commercial-lease',
    format: 'agreement',
    title: 'Shop or office lease',
    category: 'Property',
    keywords: 'commercial lease shop office godown rent',
    stamp: true,
    parties: [
      {role: 'Lessor', p: 'lessor'},
      {role: 'Lessee', p: 'lessee'},
    ],
    fields: [...who('lessor', 'Lessor'), ...who('lessee', 'Lessee'), ADDRESS, STATE],
  },
  {
    id: 'affidavit',
    format: 'affidavit',
    title: 'General affidavit',
    category: 'Affidavits',
    keywords: 'affidavit declaration sworn statement halafnama',
    stamp: true,
    parties: [{role: 'Deponent', p: 'deponent'}],
    fields: [...who('deponent', 'Deponent'), STATE, {id: 'statement', label: 'What you declare', long: true}],
  },
  {
    id: 'name-change-affidavit',
    format: 'affidavit',
    title: 'Name change affidavit',
    category: 'Affidavits',
    keywords: 'name change correction spelling marriage surname gazette',
    stamp: true,
    parties: [{role: 'Deponent', p: 'deponent'}],
    fields: [
      ...who('deponent', 'Deponent'),
      STATE,
      {id: 'oldName', label: 'Old name'},
      {id: 'newName', label: 'New name'},
    ],
  },
  {
    id: 'address-affidavit',
    format: 'affidavit',
    title: 'Address proof affidavit',
    category: 'Affidavits',
    keywords: 'address proof residence declaration',
    stamp: true,
    parties: [{role: 'Deponent', p: 'deponent'}],
    fields: [...who('deponent', 'Deponent'), STATE],
  },
  {
    id: 'gap-affidavit',
    format: 'affidavit',
    title: 'Education gap affidavit',
    category: 'Affidavits',
    keywords: 'gap year study education college admission',
    stamp: true,
    parties: [{role: 'Deponent', p: 'deponent'}],
    fields: [...who('deponent', 'Deponent'), STATE, {id: 'gap', label: 'Gap from and to, and why', long: true}],
  },
  {
    id: 'indemnity-bond',
    format: 'bond',
    title: 'Indemnity bond',
    category: 'Affidavits',
    keywords: 'indemnity bond lost document duplicate',
    stamp: true,
    parties: [{role: 'Indemnifier', p: 'indemnifier'}],
    fields: [...who('indemnifier', 'Indemnifier'), STATE, {id: 'purpose', label: 'What it is for', long: true}],
  },
  {
    id: 'partnership-deed',
    format: 'agreement',
    title: 'Partnership deed',
    category: 'Business',
    keywords: 'partnership firm deed partners business',
    stamp: true,
    parties: [
      {role: 'Partner 1', p: 'partner1'},
      {role: 'Partner 2', p: 'partner2'},
    ],
    fields: [
      {id: 'firmName', label: 'Firm name'},
      ...who('partner1', 'First partner'),
      ...who('partner2', 'Second partner'),
      ADDRESS,
      STATE,
    ],
  },
  {
    id: 'nda',
    format: 'agreement',
    title: 'Non-disclosure agreement',
    category: 'Business',
    keywords: 'nda confidentiality secret agreement',
    stamp: true,
    parties: [
      {role: 'Discloser', p: 'discloser'},
      {role: 'Recipient', p: 'recipient'},
    ],
    fields: [...who('discloser', 'Discloser'), ...who('recipient', 'Recipient'), STATE],
  },
  {
    id: 'service-agreement',
    format: 'agreement',
    title: 'Service or freelance agreement',
    category: 'Business',
    keywords: 'service freelance contractor consultant agreement work',
    stamp: true,
    parties: [
      {role: 'Client', p: 'client'},
      {role: 'Service provider', p: 'provider'},
    ],
    fields: [...who('client', 'Client'), ...who('provider', 'Service provider'), STATE],
  },
  {
    id: 'loan-agreement',
    format: 'agreement',
    title: 'Loan agreement between two people',
    category: 'Money',
    keywords: 'loan udhar borrow lend friend family',
    stamp: true,
    parties: [
      {role: 'Lender', p: 'lender'},
      {role: 'Borrower', p: 'borrower'},
    ],
    fields: [
      ...who('lender', 'Lender'),
      ...who('borrower', 'Borrower'),
      STATE,
      {id: 'amount', label: 'Amount (₹)', number: true},
    ],
  },
  {
    id: 'vehicle-sale',
    format: 'agreement',
    title: 'Vehicle sale agreement',
    category: 'Money',
    keywords: 'vehicle car bike scooter sale purchase second hand',
    stamp: true,
    parties: [
      {role: 'Seller', p: 'seller'},
      {role: 'Buyer', p: 'buyer'},
    ],
    fields: [
      ...who('seller', 'Seller'),
      ...who('buyer', 'Buyer'),
      STATE,
      {id: 'vehicle', label: 'Vehicle and registration number'},
    ],
  },
  {
    id: 'special-poa',
    format: 'poa',
    title: 'Special power of attorney',
    category: 'Property',
    keywords: 'power of attorney poa authorise represent',
    stamp: true,
    parties: [
      {role: 'Principal', p: 'principal'},
      {role: 'Attorney', p: 'attorney'},
    ],
    fields: [
      ...who('principal', 'Principal'),
      ...who('attorney', 'Attorney'),
      STATE,
      {id: 'acts', label: 'What the attorney may do', long: true},
    ],
  },
  {
    id: 'gst-authorisation',
    format: 'letter',
    letter: {
      from: 'business',
      to: 'The Proper Officer,\nGoods and Services Tax Department',
      subject: 'Authorisation of authorised signatory',
    },
    title: 'GST authorised signatory letter',
    category: 'GST',
    keywords: 'gst authorised signatory authorisation letter registration',
    stamp: false,
    parties: [{role: 'Proprietor or director', p: 'owner'}],
    fields: [
      {id: 'business', label: 'Business name'},
      ...who('owner', 'Proprietor or director'),
      {id: 'signatory', label: 'Authorised signatory’s name'},
    ],
  },
  {
    id: 'gst-noc',
    format: 'letter',
    letter: {to: 'Whomsoever it may concern', subject: 'No objection certificate for use of premises'},
    title: 'NOC from property owner for GST',
    category: 'GST',
    keywords: 'noc no objection gst registration premises owner consent',
    stamp: false,
    parties: [{role: 'Owner', p: 'owner'}],
    fields: [...who('owner', 'Property owner'), {id: 'business', label: 'Business using the premises'}, ADDRESS],
  },
  {
    id: 'board-resolution',
    format: 'resolution',
    title: 'Board resolution',
    category: 'Business',
    keywords: 'board resolution company director bank account signatory',
    stamp: false,
    parties: [{role: 'Director', p: 'director'}],
    fields: [
      {id: 'company', label: 'Company name and CIN'},
      ...who('director', 'Director signing'),
      {id: 'resolution', label: 'What the board resolves', long: true},
    ],
  },
  {
    id: 'offer-letter',
    format: 'letter',
    letter: {from: 'company', to: {field: 'employee'}, subject: 'Offer of employment'},
    title: 'Employment offer letter',
    category: 'Work',
    keywords: 'offer letter job employment hire appointment',
    stamp: false,
    parties: [{role: 'Employer', p: 'employer'}],
    fields: [
      {id: 'company', label: 'Company name'},
      ...who('employer', 'Person signing for the company'),
      {id: 'employee', label: 'Employee’s full name'},
      {id: 'role', label: 'Role'},
    ],
  },
  {
    id: 'experience-letter',
    format: 'letter',
    letter: {from: 'company', to: 'Whomsoever it may concern', subject: 'Experience certificate'},
    title: 'Experience or relieving letter',
    category: 'Work',
    keywords: 'experience relieving letter employee service certificate',
    stamp: false,
    parties: [{role: 'Employer', p: 'employer'}],
    fields: [
      {id: 'company', label: 'Company name'},
      ...who('employer', 'Person signing for the company'),
      {id: 'employee', label: 'Employee’s full name'},
    ],
  },
  {
    id: 'salary-certificate',
    format: 'letter',
    letter: {from: 'company', to: 'Whomsoever it may concern', subject: 'Salary certificate'},
    title: 'Salary certificate',
    category: 'Work',
    keywords: 'salary certificate income proof loan visa',
    stamp: false,
    parties: [{role: 'Employer', p: 'employer'}],
    fields: [
      {id: 'company', label: 'Company name'},
      ...who('employer', 'Person signing for the company'),
      {id: 'employee', label: 'Employee’s full name'},
    ],
  },
  {
    id: 'rent-receipt',
    format: 'receipt',
    title: 'Rent receipts for HRA',
    category: 'Tax',
    keywords: 'rent receipt hra house rent allowance tax',
    stamp: false,
    parties: [{role: 'Landlord', p: 'landlord'}],
    fields: [
      ...who('landlord', 'Landlord'),
      {id: 'tenant', label: 'Tenant’s full name'},
      ADDRESS,
      {id: 'rent', label: 'Monthly rent (₹)', number: true},
    ],
  },
  {
    id: 'income-declaration',
    format: 'declaration',
    title: 'Self-declaration of income',
    category: 'Tax',
    keywords: 'income declaration self certificate annual income',
    stamp: false,
    parties: [{role: 'Declarant', p: 'declarant'}],
    fields: [...who('declarant', 'Declarant'), {id: 'income', label: 'Yearly income (₹)', number: true}],
  },
];

export const blackDoc = (id) => BLACK_DOCS.find((d) => d.id === id) ?? null;
export const BLACK_DOC_CATEGORIES = [...new Set(BLACK_DOCS.map((d) => d.category))];

/** Documents matching what a person types (title, category and keywords, each word), best first; all when empty. */
export function suggestDocs(q, list = BLACK_DOCS) {
  const words = String(q ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return list;
  return list
    .map((d) => {
      const hay = `${d.title} ${d.category} ${d.keywords}`.toLowerCase();
      const title = d.title.toLowerCase();
      const score = words.reduce((n, w) => n + (title.includes(w) ? 3 : hay.includes(w) ? 1 : 0), 0);
      return {d, score};
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.d);
}

/** One answer checked against its field, or why not. */
export function answerProblem(field, raw) {
  const v = String(raw ?? '').trim();
  if (!v) return field.optional ? null : `${field.label} is needed`;
  if (field.choice && !field.choice.includes(v)) return `${field.label}: pick one of the choices`;
  if (field.date && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${field.label}: a date`;
  if (field.month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return `${field.label}: a month`;
  if (field.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(v)) return `${field.label}: a PAN like ABCDE1234F`;
  if (field.din && !/^\d{8}$/.test(v)) return `${field.label}: 8 digits`;
  if (v.length > (field.long ? 1000 : 160)) return `${field.label} is too long`;
  if (field.mobile && !/^[6-9]\d{9}$/.test(v)) return `${field.label}: a 10-digit mobile`;
  if (field.number && !(Number(v.replace(/,/g, '')) >= 0)) return `${field.label}: a number`;
  return null;
}

/** The signers of a document from its answers: [{role, name, mobile}], with any witness who gave a mobile. */
export const signersOf = (doc, answers) => [
  ...doc.parties.map((p) => ({role: p.role, name: answers[`${p.p}Name`] ?? '', mobile: answers[`${p.p}Mobile`] ?? ''})),
  ...witnessSigners(answers),
];

// ── The preview ──

/**
 * The preview's words, every `every`-th long word cut out, so a preview is never the document. Done on the server:
 * the uncut text never reaches the browser before payment. Deterministic, so the cuts stay put as the draft changes.
 */
export function cutWords(text, every = 6) {
  let n = 0;
  return String(text).replace(/[\p{L}\p{N}][\p{L}\p{N}'’.-]{3,}/gu, (w) =>
    ++n % every === 0 ? '█'.repeat(Math.min(w.length, 10)) : w,
  );
}
export const PREVIEW_MARK = 'PREVIEW · NOT VALID';

// ── Verification ──

/** Every finished Pirento Black paper carries a code like PB-7KQ2-M9XA, checked on /verify. */
export const BLACK_CODE = /^PB-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** A code from random bytes (the caller gives them, so this stays free of Node or browser crypto). */
export const blackCode = (bytes) => {
  const c = Array.from(bytes.slice(0, 8), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `PB-${c.slice(0, 4)}-${c.slice(4)}`;
};
