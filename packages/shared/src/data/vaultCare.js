// Pirento Vault's people and care rules, shared by the browser and the vault service: the nominees and trusted
// contacts a person adds, how an item is split between nominees, which records miss a nominee with their provider,
// the dates a record carries for the calendar, the claim guide a nominee sees after a release, and the free limits
// a paid Vault plan raises.
import {vaultKind} from './vault.js';

/** The Bharat ID nominee, who needs no entry: an item with no split goes to them. */
export const BHARAT_ID_NOMINEE = 'bharat-id';

export const PERSON_ROLES = ['nominee', 'trusted'];
export const PERSON_RELATIONS = [
  'Spouse',
  'Son',
  'Daughter',
  'Father',
  'Mother',
  'Brother',
  'Sister',
  'Friend',
  'Other',
];

/** Free limits; a running Vault plan replaces them with its own. */
export const VAULT_FREE = {nominees: 2, trusted: 1, family: 2};

/** A nominee or trusted contact: a name in English letters, a relation and a 10-digit Indian mobile. */
export function personProblem(p = {}) {
  if (!PERSON_ROLES.includes(p.role)) return 'Choose nominee or trusted contact';
  if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(String(p.name ?? '').trim())) return 'Write the name in English letters';
  if (!PERSON_RELATIONS.includes(p.relation)) return 'Choose how they are related to you';
  if (!/^[6-9]\d{9}$/.test(String(p.mobile ?? ''))) return 'Enter a 10-digit mobile';
  return '';
}

/**
 * How one item is split: up to 5 nominees, each a whole share of 1–100, adding up to 100. An empty split means the
 * Bharat ID nominee takes it all.
 */
export function splitProblem(to) {
  if (!Array.isArray(to)) return 'Choose who gets it';
  if (to.length === 0) return '';
  if (to.length > 5) return 'Up to 5 nominees for one item';
  const ids = new Set(to.map((t) => t.id));
  if (ids.size !== to.length) return 'Each nominee once';
  if (to.some((t) => !Number.isInteger(t.share) || t.share < 1 || t.share > 100)) return 'Each share is 1 to 100';
  if (to.reduce((n, t) => n + t.share, 0) !== 100) return 'Shares must add up to 100';
  return '';
}

/** True when a record's kind has a nominee with its provider and the owner left it empty. */
export function missesNominee(kind, fields = {}) {
  return Boolean(vaultKind(kind)?.fields.some((f) => f.id === 'nominee')) && !String(fields.nominee ?? '').trim();
}

/** The dates on a record for the calendar: [{label, on: 'YYYY-MM-DD'}]. */
export function datesOf(kind, fields = {}) {
  return (vaultKind(kind)?.fields ?? [])
    .filter((f) => f.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(String(fields[f.id] ?? '')))
    .map((f) => ({label: f.label, on: fields[f.id]}));
}

/** Days before a calendar date its reminders go. */
export const DATE_REMIND_DAYS = [30, 7];

/**
 * What a nominee does to claim each kind of item, in general terms: the papers most providers ask for and the
 * order of steps. Providers differ, so the page says to ask the provider for its own form.
 */
const COMMON = ['The death certificate (several attested copies)', 'Your own KYC: PAN, Aadhaar and a photo'];
export const CLAIM_GUIDES = {
  insurance: {
    title: 'Claim the policy',
    papers: [...COMMON, 'The policy document or its number', 'The insurer’s claim form', 'A cancelled cheque'],
    steps: [
      'Tell the insurer of the death, by its helpline or a branch, with the policy number.',
      'Fill the claim form and attach the papers.',
      'Answer any questions the insurer asks; it pays the nominee on the policy.',
    ],
  },
  bank: {
    title: 'Claim the account',
    papers: [...COMMON, 'The passbook or account number', 'The bank’s claim form for a deceased depositor'],
    steps: [
      'Visit the branch that holds the account, or write to it.',
      'Give the claim form and papers; a registered nominee is paid without a succession certificate.',
      'Without a nominee, the bank tells you what proof of legal heirs it needs.',
    ],
  },
  investments: {
    title: 'Move the holdings (transmission)',
    papers: [...COMMON, 'The folio or demat account number', 'The transmission request form', 'A cancelled cheque'],
    steps: [
      'Ask the fund house, registrar or depository participant for its transmission form.',
      'Send it with the papers; units or shares move to the nominee’s name.',
      'For shares, open a demat account in your name first if you have none.',
    ],
  },
  other: {
    title: 'Claim it',
    papers: COMMON,
    steps: ['Contact whoever holds it and ask what they need from a nominee or legal heir.'],
  },
};
const GUIDE_OF = {
  insurance: 'insurance',
  'health-insurance': 'insurance',
  bank: 'bank',
  account: 'bank',
  'mutual-fund': 'investments',
  stock: 'investments',
  etf: 'investments',
};
export const claimGuide = (kind) => CLAIM_GUIDES[GUIDE_OF[kind] ?? 'other'];
