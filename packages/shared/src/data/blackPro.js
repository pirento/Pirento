// Pirento Black for professionals, shared by the browser and the black service: who may work for clients (a CA, an
// advocate or a tax professional, checked by our team), the details they give, the work that is charged, and the
// owner key a client account's books are kept under. Money is in paise.

export const PRO_KINDS = {
  ca: {label: 'Chartered Accountant', reg: 'ICAI membership number', regRe: /^\d{6}$/},
  advocate: {label: 'Advocate', reg: 'Bar Council enrolment number', regRe: /^[A-Z]{1,4}\/?\d{1,6}\/(19|20)\d{2}$/i},
  tax: {
    label: 'Tax professional',
    reg: 'GST practitioner enrolment ID or other registration',
    regRe: /^[A-Z0-9/-]{4,30}$/i,
  },
};

// Work done for a client that goes on the professional's daily bill, at admin's prices (no price: not charged).
// A document is charged at its own price from admin's list; its e-stamp is duty, paid from the wallet at once.
export const WORK_KINDS = {
  doc: 'Document made',
  read: 'Bill or statement read by Pirento AI',
  invoice: 'Invoice made',
  gstFile: 'GST return filed',
  itrFile: 'Income tax return filed',
};
export const PRICED_WORK = ['read', 'invoice', 'gstFile', 'itrFile'];

export const PAN_RE = /^[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]$/;
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const maskPan = (pan) => (pan ? `${pan.slice(0, 2)}XXXXX${pan.slice(-3)}` : '');

/** A professional's request: what is wrong with it, or null. */
export function proProblem(p) {
  const k = PRO_KINDS[p.kind];
  if (!k) return 'Choose CA, advocate or tax professional';
  if (!p.name?.trim()) return 'Give your name as on your registration';
  if (!k.regRe.test(String(p.regNo ?? '').trim())) return `Give your ${k.reg} as it is written`;
  if (p.kind === 'advocate' && !p.council?.trim()) return 'Name the State Bar Council you are enrolled with';
  if (!PAN_RE.test(String(p.pan ?? ''))) return 'Give your PAN (10 letters and digits)';
  return null;
}

// Who a client is, and the 4th letter of a PAN that fits (the department's holder status: P person, H HUF, F firm or
// LLP, C company, T trust, A/B association or body of individuals).
export const CLIENT_TYPES = {
  individual: {label: 'Individual', pan: 'P'},
  proprietor: {label: 'Proprietor', pan: 'P'},
  huf: {label: 'HUF', pan: 'H'},
  firm: {label: 'Partnership firm', pan: 'F'},
  llp: {label: 'LLP', pan: 'F'},
  company: {label: 'Company', pan: 'C'},
  trust: {label: 'Trust', pan: 'T'},
  aop: {label: 'AOP / BOI', pan: 'AB'},
};

// What a professional does for a client, and the Black dashboard section each one opens on the client's books.
export const CLIENT_SERVICES = {
  books: {label: 'Accounting', section: 'invoices'},
  gst: {label: 'GST filing', section: 'gst'},
  itr: {label: 'ITR filing', section: 'itr'},
  audit: {label: 'Online audit', section: 'reports'},
  docs: {label: 'Documents', section: 'studio'},
};

export const GST_FREQUENCY = {monthly: 'Monthly', qrmp: 'Quarterly (QRMP)', none: 'Not registered'};

/** A client account a professional makes: what is wrong with it, or null. */
export function proClientProblem(c) {
  if (!c.name?.trim()) return 'Give the client’s name';
  if (c.type && !CLIENT_TYPES[c.type]) return 'Choose what kind of client this is';
  if (c.pan && !PAN_RE.test(c.pan)) return 'The PAN is not in the right form';
  if (c.pan && c.type && !CLIENT_TYPES[c.type].pan.includes(c.pan[3]))
    return `This PAN is not a ${CLIENT_TYPES[c.type].label.toLowerCase()}’s (its 4th letter tells)`;
  if (c.services?.some((x) => !CLIENT_SERVICES[x])) return 'Choose services from the list';
  if (c.gstFrequency && !GST_FREQUENCY[c.gstFrequency]) return 'Choose how often GST is filed';
  if (c.born && !/^\d{4}-\d{2}-\d{2}$/.test(c.born)) return 'Give the date as YYYY-MM-DD';
  if (c.gstin && !GSTIN_RE.test(c.gstin)) return 'The GSTIN is not in the right form';
  if (c.gstin && c.pan && c.gstin.slice(2, 12) !== c.pan) return 'The GSTIN does not hold this PAN';
  if (c.mobile && !/^[6-9]\d{9}$/.test(c.mobile)) return 'Give a 10-digit mobile';
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return 'Give a working email';
  return null;
}

/** The books of a client account a professional made are kept under this key; a client's own account uses their id. */
export const workspaceKey = (clientId) => `pc-${clientId}`;
