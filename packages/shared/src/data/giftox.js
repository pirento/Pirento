// Giftox rules shared by the browser and the orders service: one box to many people (a list, or people who fill in
// their own address from a link), branded boxes, delivery dates, a box you put together, bulk prices and reminders.
import {STATE_NAMES} from '../orders/invoice.js';

export const GIFTOX = {
  maxRecipients: 500, // people on one order
  messageChars: 300, // the card's message
  leadDays: 3, // the earliest delivery date is this many days from today (India time)
  maxAheadDays: 90,
  // shortcut: a fixed transit time; book from Blue Dart's transit-time answer once we read it.
  transitDays: 3,
  linkDays: 14, // a recipient's address link lasts this long
  reminders: 100, // a person's saved dates
  remindBefore: 14, // days before a saved date
  customMin: 2, // different items in a box you put together
  customMax: 8,
  customQty: 5, // of one item
};

/** The box a customer puts together from admin's items; it is not in the catalogue. */
export const CUSTOM_BOX = {slug: 'giftox-custom', name: 'Your own gift box', category: 'Your own'};

/** Boxes that can carry the buyer's logo: the team sends a mockup, and packing waits for the buyer's approval. */
export const BRANDABLE = ['giftox-corporate-signature', 'giftox-welcome-kit'];
export const BRANDING_STEPS = [
  {id: 'logo', label: 'Send your logo'},
  {id: 'mockup', label: 'Our team makes the mockup'},
  {id: 'review', label: 'Approve the mockup'},
  {id: 'approved', label: 'Approved for packing'},
];
export const brandingStep = (id) => BRANDING_STEPS.find((s) => s.id === id);

export const TELL_THEM = ['Yes, text them (no price shown)', 'No, keep it a surprise'];
export const tellsRecipient = (intake = {}) => intake.tellThem === TELL_THEM[0];

/**
 * Giftox's own checkout questions after the phone. One box to one address asks the address; a box to many people
 * (bulk) asks it per person instead. All but the address are optional.
 */
export function giftQuestions(slug, {bulk = false} = {}) {
  return [
    ...(bulk
      ? [{id: 'fromName', label: 'From (the name they see)', required: true, max: 80}]
      : [
          {id: 'recipientName', label: 'Recipient name', required: true, max: 80},
          {id: 'address', label: 'Delivery address', placeholder: 'House, street, area, city', required: true},
          {id: 'pincode', label: 'PIN code', placeholder: '6 digits', pattern: '^[1-9]\\d{5}$'},
          // The delivery state is the place of supply for GST on goods, and helps the courier.
          {id: 'state', label: 'State', options: STATE_NAMES},
          {
            id: 'recipientMobile',
            label: 'Recipient’s mobile (for the courier)',
            placeholder: '10-digit mobile number',
            pattern: '^[6-9]\\d{9}$',
            optional: true,
          },
          {id: 'fromName', label: 'From (the name they see)', optional: true, max: 80},
        ]),
    {id: 'message', label: 'Message for the card', long: true, optional: true, max: GIFTOX.messageChars},
    {
      id: 'deliverOn',
      label: 'Deliver on',
      type: 'date',
      pattern: '^\\d{4}-\\d{2}-\\d{2}$',
      optional: true,
      help: 'Leave it empty to send it as soon as it is packed. We aim for the date; the courier decides the day.',
    },
    {id: 'tellThem', label: 'Text them that a gift is coming?', options: TELL_THEM, optional: true},
    ...(BRANDABLE.includes(slug)
      ? [{id: 'branding', label: 'Put your logo on it?', options: ['Yes', 'No'], optional: true}]
      : []),
  ];
}

/** Every id Giftox's own questions take, so an admin's question never reuses one. */
export const GIFT_QUESTION_IDS = [
  ...new Set([...giftQuestions(BRANDABLE[0]), ...giftQuestions('', {bulk: true})].map((q) => q.id)),
];

// ── Dates (India time) ──

const indiaToday = (now) => new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
export const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const isDate = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') && addDays(iso, 0) === iso;

/** The first date a delivery may be asked for. */
export const earliestDelivery = (now = new Date()) => addDays(indiaToday(now), GIFTOX.leadDays);

export function deliverOnProblem(iso, now = new Date()) {
  if (!isDate(iso)) return 'Choose a delivery date';
  if (iso < earliestDelivery(now)) return `Choose a delivery date at least ${GIFTOX.leadDays} days from today`;
  if (iso > addDays(indiaToday(now), GIFTOX.maxAheadDays))
    return `Choose a delivery date within ${GIFTOX.maxAheadDays} days`;
  return null;
}

/** When a parcel asked for on a date is booked: the transit time before it, at the start of that India day. */
export const shipFromOf = (iso) => (iso ? new Date(`${addDays(iso, -GIFTOX.transitDays)}T00:00:00+05:30`) : null);

// ── Recipients ──

const MOBILE = /^[6-9]\d{9}$/;
const PINCODE = /^[1-9]\d{5}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const RECIPIENT_COLUMNS = ['name', 'mobile', 'email', 'address', 'pincode', 'state'];

/** A recipient row with its spaces trimmed, the mobile's +91 or 0 dropped and the state spelt as GST lists it. */
export function cleanRecipient(raw = {}) {
  const text = (k, max) =>
    String(raw[k] ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, max);
  const state = text('state', 60);
  return {
    name: text('name', 80),
    mobile: text('mobile', 20)
      .replace(/[\s-]/g, '')
      .replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, ''),
    email: text('email', 120).toLowerCase(),
    address: text('address', 300),
    pincode: text('pincode', 6),
    state: STATE_NAMES.find((s) => s.toLowerCase() === state.toLowerCase()) ?? state,
  };
}

/** Why a (cleaned) recipient cannot go on an order, or null. No address means they fill it in from a link. */
export function recipientProblem(r) {
  if (!r.name) return 'Name missing';
  if (!MOBILE.test(r.mobile)) return 'A 10-digit mobile number is needed';
  if (r.email && !EMAIL.test(r.email)) return 'The email looks wrong';
  if (!r.address) {
    return r.pincode || r.state
      ? 'Give the full address, or leave address, PIN code and state empty for them to fill in'
      : null;
  }
  return addressProblem(r);
}

/** Checks an address a buyer or a recipient gives. */
export function addressProblem({address, pincode, state}) {
  if (!address || address.length < 10) return 'The address is too short';
  if (!PINCODE.test(pincode ?? '')) return 'A 6-digit PIN code is needed';
  if (!STATE_NAMES.includes(state)) return 'Choose the state';
  return null;
}

/** The cells of a CSV text (commas, double quotes, CRLF or LF), row by row. */
export function csvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') ((cell += '"'), i++);
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') (row.push(cell), (cell = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      ((row = []), (cell = ''));
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim()));
}

/**
 * Recipients from a CSV in RECIPIENT_COLUMNS order (a header row is skipped): the rows that pass and, for those
 * that do not, the line number and why.
 */
export function recipientsFromCsv(text) {
  const lines = csvRows(String(text ?? ''));
  const first = lines[0]?.[0]?.trim().toLowerCase();
  const start = first === 'name' ? 1 : 0;
  const rows = [];
  const problems = [];
  lines.slice(start).forEach((cells, i) => {
    const r = cleanRecipient(Object.fromEntries(RECIPIENT_COLUMNS.map((k, j) => [k, cells[j]])));
    const problem = recipientProblem(r);
    if (problem) problems.push({line: i + start + 1, name: r.name, problem});
    else rows.push(r);
  });
  if (rows.length + problems.length > GIFTOX.maxRecipients) {
    problems.unshift({line: 0, problem: `Up to ${GIFTOX.maxRecipients} people on one order`});
  }
  return {rows, problems};
}

// ── Prices ──

/** The bulk discount for this many boxes: the best tier reached (tiers are admin's, none until set). */
export const bulkPct = (tiers = [], count = 0) =>
  tiers.filter((t) => count >= t.min).reduce((pct, t) => Math.max(pct, t.pct), 0);

/** The discount in paise on a full price, rounded down to the rupee. */
export const bulkDiscount = (full, pct) => Math.floor((full * pct) / 100 / 100) * 100;

export function tiersProblem(tiers) {
  if (!Array.isArray(tiers) || tiers.length > 5) return 'Up to 5 tiers';
  for (const t of tiers) {
    if (!Number.isInteger(t.min) || t.min < 2 || t.min > GIFTOX.maxRecipients)
      return `Each tier starts at 2 to ${GIFTOX.maxRecipients} boxes`;
    if (typeof t.pct !== 'number' || t.pct <= 0 || t.pct > 50) return 'Each discount is above 0% and at most 50%';
  }
  if (new Set(tiers.map((t) => t.min)).size !== tiers.length) return 'Two tiers start at the same number';
  return null;
}

/**
 * A box put together from admin's items: its lines and total in paise (the items' prices plus the packing fee),
 * or why not. `items` are the live items; `chosen` is [{id, qty}].
 */
export function customBoxOf(items, chosen, fee = 0) {
  const ids = (chosen ?? []).map((c) => c.id);
  if (new Set(ids).size !== ids.length) return {error: 'An item is chosen twice'};
  if (ids.length < GIFTOX.customMin || ids.length > GIFTOX.customMax)
    return {error: `Choose ${GIFTOX.customMin} to ${GIFTOX.customMax} different items`};
  const lines = [];
  for (const c of chosen) {
    const item = items.find((i) => String(i._id ?? i.id) === c.id && i.active);
    if (!item) return {error: 'An item is no longer on offer'};
    if (!Number.isInteger(c.qty) || c.qty < 1 || c.qty > GIFTOX.customQty)
      return {error: `Up to ${GIFTOX.customQty} of one item`};
    lines.push({id: c.id, name: item.name, qty: c.qty, price: item.price});
  }
  return {lines, total: lines.reduce((n, l) => n + l.price * l.qty, 0) + fee};
}

// ── Reminders ──

export const OCCASIONS = ['Festival', 'Birthday', 'Work anniversary', 'Anniversary', 'Other'];

/** The next time a saved date comes round on or after today: itself, or for a yearly one this year's or next year's. */
export function nextOccurrence({date, yearly}, now = new Date()) {
  const today = indiaToday(now);
  if (!yearly) return date >= today ? date : null;
  const md = date.slice(5);
  const on = (y) => (md === '02-29' && !isDate(`${y}-02-29`) ? `${y}-02-28` : `${y}-${md}`);
  const year = Number(today.slice(0, 4));
  return on(year) >= today ? on(year) : on(year + 1);
}

/** The India date a reminder for that occurrence goes out. */
export const remindOn = (iso) => addDays(iso, -GIFTOX.remindBefore);
export const dateOk = isDate;
