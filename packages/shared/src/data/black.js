// Pirento Black's self-serve tools, shared by the browser and the black service: the documents a person makes with
// Pirento AI (each laid out in a fixed format, blackFormats.js), the preview's cut words, the verification code every
// finished paper carries, and the small checks the books, GST and ITR parts share.

import {witnessSigners} from './blackFormats.js';

// ── Documents ──
// `fields` are the template's own questions, one fact each, in `group`s that become the steps of the form (a party's
// details come from the format, see stepsOf). `parties` are who signs with Aadhaar eSign (their name and mobile field
// ids). `stamp`: usually made on stamp paper, so an e-stamp of the state's value is attached (admin sets the values;
// Pirento never guesses a duty).
const who = (p, label) => [
  {id: `${p}Name`, label: `${label}’s full name (as on PAN)`},
  {id: `${p}Mobile`, label: `${label}’s mobile (for Aadhaar eSign)`, mobile: true},
];
const g = (group, fields) => fields.map((f) => ({...f, group}));
const STATE = {id: 'state', label: 'State the document is made in', state: true};
const PREMISES = (what = 'property') => ({id: 'address', label: `Full address of the ${what}`, long: true});
const START = {id: 'startDate', label: 'Starts on', date: true};
const MONTHS_FOR = {id: 'months', label: 'For how many months (11 is usual)', number: true};
const RENT = {id: 'rent', label: 'Monthly rent (₹)', number: true};
const DEPOSIT = {id: 'deposit', label: 'Security deposit (₹)', number: true};
const DUE_DAY = {id: 'dueDay', label: 'Rent is paid by which day of the month', number: true};
const NOTICE = {id: 'noticeMonths', label: 'Notice to end it (months)', number: true};
const LOCK_IN = {id: 'lockInMonths', label: 'Lock-in period (months)', number: true, optional: true};
const RAISE = {id: 'raisePct', label: 'Rent increase on renewal (%)', number: true, optional: true};
const COURT = {id: 'court', label: 'City whose courts settle disputes'};
const PURPOSE = {id: 'purpose', label: 'Where it will be submitted (office, bank, college)'};
const COMPANY = {id: 'company', label: 'Company or business name'};
const EMPLOYEE = {id: 'employee', label: 'Employee’s full name'};
const DESIGNATION = {id: 'designation', label: 'Employee’s designation'};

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
      ...g('The home', [
        PREMISES('home let'),
        STATE,
        {id: 'furnishing', label: 'Furnishing', choice: ['Unfurnished', 'Semi-furnished', 'Fully furnished']},
        {id: 'occupants', label: 'Who will live there', choice: ['Family', 'Bachelors', 'Company lease']},
      ]),
      ...g('Rent and term', [START, MONTHS_FOR, RENT, DUE_DAY, DEPOSIT, RAISE]),
      ...g('House rules', [
        NOTICE,
        LOCK_IN,
        {id: 'bills', label: 'Electricity and water bills are paid by', choice: ['Tenant', 'Owner']},
        {id: 'maintenance', label: 'Society maintenance is paid by', choice: ['Owner', 'Tenant', 'No maintenance']},
        {id: 'pets', label: 'Pets allowed', choice: ['No', 'Yes']},
      ]),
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
    fields: [
      ...who('lessor', 'Lessor'),
      ...who('lessee', 'Lessee'),
      ...g('The premises', [
        PREMISES('shop or office'),
        STATE,
        {id: 'area', label: 'Area (sq ft)', number: true, optional: true},
        {id: 'use', label: 'Used as (shop, office, godown …)'},
      ]),
      ...g('Rent and term', [
        START,
        MONTHS_FOR,
        RENT,
        {id: 'gstOnRent', label: 'GST on the rent', choice: ['Not charged', 'Charged extra', 'Included']},
        DUE_DAY,
        DEPOSIT,
        RAISE,
      ]),
      ...g('Rules', [NOTICE, LOCK_IN, COURT]),
    ],
  },
  {
    id: 'affidavit',
    format: 'affidavit',
    title: 'General affidavit',
    category: 'Affidavits',
    keywords: 'affidavit declaration sworn statement halafnama',
    stamp: true,
    parties: [{role: 'Deponent', p: 'deponent'}],
    fields: [
      ...who('deponent', 'Deponent'),
      ...g('What you swear', [STATE, PURPOSE, {id: 'statement', label: 'What you declare, in your words', long: true}]),
    ],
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
      ...g('The name', [
        STATE,
        {id: 'oldName', label: 'Old name, exactly as written before'},
        {id: 'newName', label: 'New name'},
        {id: 'reason', label: 'Why it changed', choice: ['Marriage', 'Spelling correction', 'Personal choice']},
        {id: 'oldIn', label: 'Documents that carry the old name', optional: true},
        PURPOSE,
      ]),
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
    fields: [
      ...who('deponent', 'Deponent'),
      ...g('The address', [
        STATE,
        {id: 'since', label: 'Living there since', date: true},
        {id: 'holding', label: 'The home is', choice: ['Owned by me', 'Rented', 'My family’s']},
        PURPOSE,
      ]),
    ],
  },
  {
    id: 'gap-affidavit',
    format: 'affidavit',
    title: 'Education gap affidavit',
    category: 'Affidavits',
    keywords: 'gap year study education college admission',
    stamp: true,
    parties: [{role: 'Deponent', p: 'deponent'}],
    fields: [
      ...who('deponent', 'Deponent'),
      ...g('The gap', [
        STATE,
        {id: 'lastPassed', label: 'Last exam passed, and the year'},
        {id: 'gapFrom', label: 'Gap from', month: true},
        {id: 'gapTo', label: 'Gap to', month: true},
        {id: 'gapReason', label: 'What you did in the gap, and why', long: true},
        {id: 'course', label: 'Course or college you are applying to'},
      ]),
    ],
  },
  {
    id: 'indemnity-bond',
    format: 'bond',
    title: 'Indemnity bond',
    category: 'Affidavits',
    keywords: 'indemnity bond lost document duplicate',
    stamp: true,
    parties: [{role: 'Indemnifier', p: 'indemnifier'}],
    fields: [
      ...who('indemnifier', 'Indemnifier'),
      ...g('What it covers', [
        STATE,
        {id: 'item', label: 'Document lost or being replaced (share certificate, FD receipt …)'},
        {id: 'itemNo', label: 'Its number'},
        {id: 'issuer', label: 'Issued by (bank, company, office)'},
        {id: 'lostOn', label: 'Lost on', date: true, optional: true},
        {id: 'fir', label: 'Police complaint or FIR number', optional: true},
        {id: 'value', label: 'Value covered (₹)', number: true, optional: true},
      ]),
    ],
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
      ...who('partner1', 'First partner'),
      ...who('partner2', 'Second partner'),
      ...g('The firm', [
        {id: 'firmName', label: 'Firm name'},
        {id: 'business', label: 'Business the firm does'},
        PREMISES('firm’s place of business'),
        STATE,
        {id: 'startDate', label: 'Partnership starts on', date: true},
      ]),
      ...g('Money and shares', [
        {id: 'capital1', label: 'First partner’s capital (₹)', number: true},
        {id: 'capital2', label: 'Second partner’s capital (₹)', number: true},
        {id: 'share1', label: 'First partner’s share of profit and loss (%)', number: true},
        {id: 'share2', label: 'Second partner’s share of profit and loss (%)', number: true},
        {id: 'bank', label: 'Bank account operated by', choice: ['Either partner', 'Both partners jointly']},
        COURT,
      ]),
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
    fields: [
      ...who('discloser', 'Discloser'),
      ...who('recipient', 'Recipient'),
      ...g('What is kept secret', [
        STATE,
        {id: 'reason', label: 'Why the information is shared (the project or talks)'},
        {id: 'kind', label: 'Who shares', choice: ['Only the Discloser (one way)', 'Both sides (mutual)']},
        START,
        {id: 'years', label: 'Kept secret for how many years', number: true},
        COURT,
      ]),
    ],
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
    fields: [
      ...who('client', 'Client'),
      ...who('provider', 'Service provider'),
      ...g('The work', [
        STATE,
        {id: 'work', label: 'The work to be done', long: true},
        START,
        {id: 'endDate', label: 'Ends on', date: true, optional: true},
        {id: 'owner', label: 'Who owns what is made', choice: ['Client, once paid', 'Service provider']},
      ]),
      ...g('Payment', [
        {id: 'fee', label: 'Fee (₹)', number: true},
        {
          id: 'payTerms',
          label: 'Paid',
          choice: ['Once, on delivery', 'Monthly', 'In milestones', 'Half before, half after'],
        },
        {id: 'payDays', label: 'Invoices paid within (days)', number: true},
        {id: 'noticeDays', label: 'Notice to end it (days)', number: true},
        COURT,
      ]),
    ],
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
      ...g('The loan', [
        STATE,
        {id: 'amount', label: 'Amount lent (₹)', number: true},
        {id: 'givenOn', label: 'Given on', date: true},
        {id: 'mode', label: 'Given by', choice: ['Bank transfer', 'UPI', 'Cheque', 'Cash']},
        {id: 'interest', label: 'Interest a year (%; 0 for none)', number: true},
      ]),
      ...g('Paying it back', [
        {id: 'repay', label: 'Paid back', choice: ['In one payment', 'In monthly instalments']},
        {id: 'repayBy', label: 'Fully paid back by', date: true},
        {id: 'instalment', label: 'Monthly instalment (₹), if in instalments', number: true, optional: true},
        COURT,
      ]),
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
      ...g('The vehicle', [
        {id: 'vehicle', label: 'Make and model'},
        {id: 'regNo', label: 'Registration number'},
        {id: 'engineNo', label: 'Engine number'},
        {id: 'chassisNo', label: 'Chassis number'},
        {id: 'year', label: 'Year of manufacture', number: true},
      ]),
      ...g('The sale', [
        STATE,
        {id: 'price', label: 'Sale price (₹)', number: true},
        {id: 'mode', label: 'Paid by', choice: ['Bank transfer', 'UPI', 'Cheque', 'Cash']},
        {id: 'handover', label: 'Handed over on', date: true},
        {id: 'rcBy', label: 'RC transfer (Form 29 and 30) filed by', choice: ['Buyer', 'Seller']},
      ]),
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
      ...g('The powers', [
        STATE,
        {id: 'matter', label: 'The matter it is for (a property, a bank account, a case …)'},
        {id: 'acts', label: 'What the attorney may do', long: true},
        {id: 'until', label: 'Valid until', date: true, optional: true},
      ]),
    ],
  },
  {
    id: 'gst-authorisation',
    format: 'letter',
    letter: {
      from: 'business',
      to: 'The Jurisdictional GST Officer,\nGoods and Services Tax Department',
      office: 'gstOffice',
      subject: 'Letter of authorisation of authorised signatory',
      accept: 'signatory',
    },
    title: 'GST authorised signatory letter',
    category: 'GST',
    keywords: 'gst authorised signatory authorisation letter registration',
    stamp: false,
    parties: [
      {role: 'Proprietor or director', p: 'owner'},
      {role: 'Authorised signatory', p: 'signatory'},
    ],
    fields: [
      ...who('owner', 'Proprietor, partner or director'),
      ...who('signatory', 'Authorised signatory'),
      ...g('The business', [
        {id: 'business', label: 'Legal name of the business'},
        {id: 'constitution', label: 'Business type', choice: ['Proprietorship', 'Partnership', 'Company', 'LLP']},
        {id: 'gstin', label: 'GSTIN, if already registered', optional: true},
        {id: 'gstOffice', label: 'GST ward, circle or range', optional: true},
        {id: 'signatoryRole', label: 'Authorised signatory’s designation'},
        {id: 'signatoryPan', label: 'Authorised signatory’s PAN', pan: true},
      ]),
    ],
  },
  {
    id: 'gst-noc',
    format: 'letter',
    letter: {
      to: 'The Jurisdictional GST Officer,\nGoods and Services Tax Department',
      subject: 'No objection certificate for use of premises',
    },
    title: 'NOC from property owner for GST',
    category: 'GST',
    keywords: 'noc no objection gst registration premises owner consent',
    stamp: false,
    parties: [{role: 'Owner', p: 'owner'}],
    fields: [
      ...who('owner', 'Property owner'),
      ...g('The premises', [
        {id: 'business', label: 'Business using the premises'},
        {id: 'user', label: 'Name of the person running it'},
        PREMISES('premises'),
        {id: 'basis', label: 'The premises are', choice: ['Let on rent', 'Given free of rent']},
        {id: 'relation', label: 'Your relation to them, if family', optional: true},
      ]),
    ],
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
      ...who('director', 'Director signing'),
      ...g('The company', [
        {id: 'company', label: 'Company name'},
        {id: 'cin', label: 'CIN'},
        {id: 'office', label: 'Registered office address', long: true},
      ]),
      ...g('The resolution', [
        {
          id: 'about',
          label: 'What it is about',
          choice: ['Open a bank account', 'Authorised signatory', 'GST or other registration', 'Other'],
        },
        {id: 'resolution', label: 'What the board resolves, in your words', long: true},
        {id: 'authorised', label: 'Who is authorised (name and designation)', optional: true},
      ]),
    ],
  },
  {
    id: 'legal-notice',
    format: 'letter',
    letter: {from: 'chamber', to: {field: 'noticee'}, office: 'noticeeAddress', subject: 'Legal notice'},
    title: 'Legal notice',
    category: 'Legal',
    keywords: 'legal notice advocate demand vakil notice',
    stamp: false,
    parties: [{role: 'Advocate', p: 'advocate'}],
    fields: [
      ...who('advocate', 'Advocate'),
      ...g('The advocate', [{id: 'chamber', label: 'Advocate’s name and office, as on the letterhead'}]),
      ...g('Your client', [
        {id: 'clientName', label: 'Client’s full name (on whose behalf it is sent)'},
        {id: 'clientAddress', label: 'Client’s address', long: true},
      ]),
      ...g('The other side', [
        {id: 'noticee', label: 'Name of the person or company it is sent to'},
        {id: 'noticeeAddress', label: 'Their address', long: true},
      ]),
      ...g('The matter', [
        {id: 'facts', label: 'What happened, in order, with dates', long: true},
        {id: 'demand', label: 'What your client asks them to do', long: true},
        {id: 'replyDays', label: 'Days given to do it', number: true},
        {
          id: 'remedy',
          label: 'What follows if they do not',
          choice: ['Civil suit', 'Criminal complaint', 'Consumer complaint', 'Proceedings as advised'],
        },
      ]),
    ],
  },
  {
    id: 'cheque-bounce-notice',
    format: 'letter',
    letter: {
      from: 'chamber',
      to: {field: 'drawer'},
      office: 'drawerAddress',
      subject: 'Notice under Section 138 of the Negotiable Instruments Act, 1881',
    },
    title: 'Cheque bounce notice (Section 138)',
    category: 'Legal',
    keywords: 'cheque bounce dishonour 138 negotiable instruments notice',
    stamp: false,
    parties: [{role: 'Advocate', p: 'advocate'}],
    fields: [
      ...who('advocate', 'Advocate'),
      ...g('The advocate', [{id: 'chamber', label: 'Advocate’s name and office, as on the letterhead'}]),
      ...g('Your client (the payee)', [
        {id: 'clientName', label: 'Payee’s full name'},
        {id: 'clientAddress', label: 'Payee’s address', long: true},
      ]),
      ...g('Who gave the cheque', [
        {id: 'drawer', label: 'Drawer’s full name'},
        {id: 'drawerAddress', label: 'Drawer’s address', long: true},
        {id: 'debt', label: 'What the cheque was given for', long: true},
      ]),
      ...g('The cheque', [
        {id: 'chequeNo', label: 'Cheque number'},
        {id: 'chequeDate', label: 'Date on the cheque', date: true},
        {id: 'chequeBank', label: 'Bank and branch it is drawn on'},
        {id: 'amount', label: 'Amount (₹)', number: true},
        {id: 'returnedOn', label: 'Date of the bank’s return memo (the notice goes within 30 days of it)', date: true},
        {
          id: 'returnReason',
          label: 'Reason the bank gave',
          choice: [
            'Funds insufficient',
            'Exceeds arrangement',
            'Payment stopped by drawer',
            'Account closed',
            'Signature differs',
          ],
        },
      ]),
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
      ...who('employer', 'Person signing for the company'),
      ...g('The job', [
        COMPANY,
        EMPLOYEE,
        {id: 'role', label: 'Role'},
        {id: 'location', label: 'Work location'},
        {id: 'joinOn', label: 'Joining date', date: true},
      ]),
      ...g('Pay and terms', [
        {id: 'ctc', label: 'Pay a year, CTC (₹)', number: true},
        {id: 'probation', label: 'Probation (months)', number: true},
        {id: 'noticeDays', label: 'Notice period (days)', number: true},
        {id: 'acceptBy', label: 'Accept the offer by', date: true},
      ]),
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
      ...who('employer', 'Person signing for the company'),
      ...g('The employee', [
        COMPANY,
        EMPLOYEE,
        DESIGNATION,
        {id: 'fromDate', label: 'Worked from', date: true},
        {id: 'toDate', label: 'Last working day', date: true},
        {id: 'relieved', label: 'Also a relieving letter', choice: ['Yes', 'No']},
      ]),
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
      ...who('employer', 'Person signing for the company'),
      ...g('The employee', [
        COMPANY,
        EMPLOYEE,
        DESIGNATION,
        {id: 'joinOn', label: 'Working here since', date: true},
        {id: 'gross', label: 'Monthly gross salary (₹)', number: true},
        {id: 'net', label: 'Monthly take-home salary (₹)', number: true, optional: true},
        PURPOSE,
      ]),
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
      ...g('The rent', [{id: 'tenant', label: 'Tenant’s full name'}, PREMISES('home rented'), RENT]),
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
    fields: [
      ...who('declarant', 'Declarant'),
      ...g('The income', [
        {id: 'fy', label: 'Financial year (e.g. 2025-26)'},
        {id: 'income', label: 'Total income that year (₹)', number: true},
        {id: 'sources', label: 'Where it comes from (salary, farming, shop …)'},
        {id: 'occupation', label: 'Your occupation'},
        PURPOSE,
      ]),
    ],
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
  // The paper prints in English with a Latin font, so other scripts would come out as '?'.
  // shortcut: English only, add an embedded Devanagari font with shaping when Hindi documents are offered.
  if (/[^\x20-\x7e\xa0-\xff\n₹‘’“”–—]/.test(v)) return `${field.label}: write it in English letters, as on PAN`;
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
