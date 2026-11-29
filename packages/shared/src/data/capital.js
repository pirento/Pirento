// Pirento Capital's rules, shared by the capital service and the web app: the Pirento credit score, the five risk
// stages, the limit that grows with a person's history, how risky one amount is, fees, masked details, and what a
// business gives when it joins Pirento Capital for Business.
import {STATE_NAMES, gstState, isGstin, stateOfGstin} from '../orders/invoice.js';

export const RISK_STAGES = [
  {stage: 1, name: 'Very low risk', min: 750},
  {stage: 2, name: 'Low risk', min: 680},
  {stage: 3, name: 'Medium risk', min: 600},
  {stage: 4, name: 'High risk', min: 500},
  {stage: 5, name: 'Very high risk', min: 0},
];
export const stageName = (stage) => RISK_STAGES.find((s) => s.stage === stage)?.name ?? '';

/** What the team sets in admin → Pirento Capital → Settings, and what it starts at. Amounts in paise. */
export const CAPITAL_DEFAULTS = {
  feeBps: 100, // 1% of each settled bill or repaid loan, taken from the side receiving the money
  flatFee: 0,
  graceDays: 5, // days after the month ends before the bill is cut (3 to 5)
  aadhaarAbove: 1000000, // ₹10,000: approvals above this are confirmed with an Aadhaar OTP; below, the PIN and birth date
  esignAbove: 2500000, // ₹25,000: bills and loans above this are Aadhaar eSigned and e-stamped; below, the Bharat ID PIN
  agreementFee: 0, // charged from the wallet when the yearly agreement is sent for eSign (the e-stamp and Digio's cost)
  defaultAfterDays: 7, // unpaid this many days after the due date: a default
  maxLimit: 50000000, // ₹5,00,000
  maxEntriesPerDay: 10, // entries one customer may take in an India day, across shops
  maxShopsPerDay: 3, // different shops one customer may take udhar at in a day
  basicLimit: 500000, // ₹5,000: the most for a Basic Bharat ID (started at a shop, video KYC not done yet)
  // The starting limit for each stage, before history adds to it.
  stageLimits: [2500000, 1500000, 700000, 200000, 0],
};

/** The credit agreement runs a year; renewal opens this many days before it ends. */
export const AGREEMENT_MONTHS = 12;
export const RENEW_DAYS = 30;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const monthsSince = (d, now) => (d ? Math.max(0, (now - new Date(d)) / (30.44 * 86_400_000)) : 0);

/**
 * The Pirento credit score (300–900), its stage and limit, and the plain reasons behind them. Inputs are summaries:
 * `id` from identity (status, kycDone, issuedAt), `wallet` from the wallet (since, in90 in paise), `history` from
 * Capital itself (onTime, late, defaults still unpaid, repaidDefaults), and `insured`.
 * No live Bharat ID, no credit; an unpaid default is always stage 5 with no limit.
 */
export function creditScore(
  {id = {}, wallet = {}, history = {}, insured = false},
  settings = CAPITAL_DEFAULTS,
  now = new Date(),
) {
  const factors = [];
  if (id.status !== 'approved') {
    return {
      score: 300,
      stage: 5,
      limit: 0,
      factors: [{good: false, text: id.status === 'suspended' ? 'Bharat ID is suspended' : 'No issued Bharat ID yet'}],
      next: null,
      tips: [id.status === 'suspended' ? 'Ask our team why your Bharat ID is suspended' : 'Get your Bharat ID'],
    };
  }
  let score = 450;
  factors.push({good: true, text: 'Bharat ID issued'});
  if (id.kycDone) {
    score += 60;
    factors.push({good: true, text: 'Video KYC done on Digio'});
  }
  const idMonths = Math.min(24, monthsSince(id.issuedAt, now));
  score += Math.round(idMonths * 3);
  const walletMonths = Math.min(24, monthsSince(wallet.since, now));
  score += Math.round(walletMonths * 2);
  if (walletMonths >= 6) factors.push({good: true, text: 'Wallet in use for over 6 months'});
  const in90 = wallet.in90 ?? 0;
  score += Math.round(Math.min(in90 / 1_000_000, 5) * 10); // up to +50 at ₹50,000 in 90 days
  const onTime = history.onTime ?? 0;
  const late = history.late ?? 0;
  score += Math.min(onTime * 15, 180) - late * 30 - (history.repaidDefaults ?? 0) * 60;
  if (onTime) factors.push({good: true, text: `${onTime} bill${onTime === 1 ? '' : 's'} paid on time`});
  if (late) factors.push({good: false, text: `${late} bill${late === 1 ? '' : 's'} paid late`});
  if (history.repaidDefaults) factors.push({good: false, text: 'Defaulted before, repaid later'});
  if (insured) {
    score += 30;
    factors.push({good: true, text: 'Verified insurance cover'});
  }
  score = clamp(score, 300, 900);

  if (history.defaults) {
    factors.unshift({good: false, text: 'An unpaid default'});
    return {score: 300, stage: 5, limit: 0, factors, next: null, tips: ['Pay the unpaid bill to open Capital again']};
  }
  const stage = RISK_STAGES.find((s) => score >= s.min).stage;
  const basic = id.level === 'basic';
  if (basic) factors.push({good: false, text: 'Basic Bharat ID: do the video KYC for your full limit'});
  // No fixed amount: the stage's start grows 10% for each bill paid on time (up to double) plus a fifth of what came
  // into the wallet in 90 days, never above the team's maximum.
  const base = settings.stageLimits[stage - 1] ?? 0;
  const grown = base ? Math.min(settings.maxLimit, Math.round(base * Math.min(2, 1 + onTime * 0.1) + in90 / 5)) : 0;
  // A Basic Bharat ID (no video KYC yet) never goes above the team's Basic limit.
  const limit = basic ? Math.min(grown, settings.basicLimit) : grown;
  // What would move the score most, in the order it would help.
  const tips = [
    basic && 'Do the video KYC on your phone for a Full Bharat ID (+60, and your full limit)',
    !basic && !id.kycDone && 'Do the video KYC on Digio (+60)',
    !insured && 'Keep credit insurance active (+30)',
    onTime < 12 && 'Pay each bill on time (+15 each, and your limit grows 10%)',
    walletMonths < 6 && 'Keep using your Pirento wallet (+2 a month)',
    in90 < 5_000_000 && 'Add money to your wallet regularly (up to +50)',
  ].filter(Boolean);
  const up = RISK_STAGES.find((s) => s.stage === stage - 1);
  return {score, stage, limit, factors, next: up ? {stage: up.stage, points: up.min - score} : null, tips};
}

/**
 * How risky giving `amount` (paise) is to someone with this profile: the stage for that amount and what is safe.
 * Using more of what is left raises the stage; beyond it is stage 5.
 */
export function safeFor({stage, limit, used = 0}, amount) {
  const left = Math.max(0, limit - used);
  if (!left || amount > left) return {stage: 5, safeUpTo: left, ok: false};
  const share = amount / left;
  const bump = share <= 0.4 ? 0 : share <= 0.7 ? 1 : 2;
  return {stage: Math.min(5, stage + bump), safeUpTo: left, ok: true};
}

/** Pirento's fee on a settled amount (paise), never more than the amount. */
export const feeOf = (amount, {feeBps, flatFee} = CAPITAL_DEFAULTS) =>
  Math.min(amount, Math.round((amount * feeBps) / 10_000) + flatFee);

/** "Ravi Kumar" → "R*** K***": enough for the shop to recognise, too little to use elsewhere. */
export const maskName = (name) =>
  String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => `${w[0].toUpperCase()}***`)
    .join(' ');
export const maskMobile = (m) => (m ? `+91 ••••• ${String(m).slice(-5)}` : '');
export const maskBharatId = (b) => (b ? `•••• •• ${String(b).slice(-4)}` : '');

export const MERCHANT_TYPES = [
  'Proprietorship',
  'Partnership',
  'LLP',
  'Private Limited',
  'Public Limited',
  'Trust or society',
  'Other',
];

/**
 * What a business gives when it joins Pirento Capital for Business, in the order the form asks. The browser shows
 * these; the capital service checks the same with `merchantProblems`.
 */
export const MERCHANT_FIELDS = [
  {
    id: 'legalName',
    label: 'Legal name of the business',
    group: 'Company',
    required: true,
    max: 120,
    hint: 'As on your GST certificate',
  },
  {
    id: 'shopName',
    label: 'Shop or trade name',
    group: 'Company',
    required: true,
    max: 80,
    hint: 'What customers know you by',
  },
  {id: 'businessType', label: 'Type of business', group: 'Company', required: true, options: MERCHANT_TYPES},
  {
    id: 'category',
    label: 'What you sell',
    group: 'Company',
    required: true,
    max: 60,
    hint: 'Kirana, medical, hardware…',
  },
  {id: 'gstin', label: 'GSTIN', group: 'Tax', required: true, upper: true, hint: '15 characters'},
  {
    id: 'pan',
    label: 'PAN of the business',
    group: 'Tax',
    required: true,
    upper: true,
    hint: 'The PAN inside your GSTIN',
  },
  {id: 'udyam', label: 'Udyam registration (optional)', group: 'Tax', upper: true, hint: 'UDYAM-XX-00-0000000'},
  {id: 'address', label: 'Shop address', group: 'Address', required: true, max: 300},
  {id: 'city', label: 'City', group: 'Address', required: true, max: 60},
  {id: 'state', label: 'State', group: 'Address', required: true, options: STATE_NAMES},
  {id: 'pincode', label: 'PIN code', group: 'Address', required: true, hint: '6 digits'},
  {
    id: 'contactName',
    label: 'Your name',
    group: 'Contact',
    required: true,
    max: 80,
    hint: 'The owner or the person authorised',
  },
  {id: 'phone', label: 'Business mobile', group: 'Contact', required: true, hint: '10 digits'},
  {id: 'email', label: 'Business email', group: 'Contact', required: true, max: 120},
  {id: 'website', label: 'Website (optional)', group: 'Contact', max: 200},
];

const CHECKS = {
  gstin: (v) => (isGstin(v) ? '' : 'That GSTIN does not look right'),
  pan: (v) => (/^[A-Z]{5}\d{4}[A-Z]$/.test(v) ? '' : 'Enter a 10-character PAN'),
  udyam: (v) => (!v || /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(v) ? '' : 'Udyam numbers look like UDYAM-UP-00-0000000'),
  state: (v) => (gstState(v) ? '' : 'Pick a state'),
  pincode: (v) => (/^[1-9]\d{5}$/.test(v) ? '' : 'Enter a 6-digit PIN code'),
  phone: (v) => (/^[6-9]\d{9}$/.test(v.replace(/^(\+91|0)/, '').replace(/\s/g, '')) ? '' : 'Enter a 10-digit mobile'),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter an email'),
  website: (v) => (!v || /^https:\/\/[^\s]+\.[^\s]+$/.test(v) ? '' : 'Start it with https://'),
  businessType: (v) => (MERCHANT_TYPES.includes(v) ? '' : 'Pick a type'),
};

/** Trims and upper-cases the fields the way they are stored. */
export const cleanMerchant = (input = {}) =>
  Object.fromEntries(
    MERCHANT_FIELDS.map((f) => {
      const v = String(input[f.id] ?? '')
        .trim()
        .replace(/\s+/g, ' ');
      return [f.id, f.upper ? v.toUpperCase().replace(/\s/g, '') : v];
    }),
  );

/** {field: message} for every problem; empty when the details can be sent. The GSTIN must hold the PAN and the state. */
export function merchantProblems(input) {
  const m = cleanMerchant(input);
  const out = {};
  for (const f of MERCHANT_FIELDS) {
    const v = m[f.id];
    if (!v) {
      if (f.required) out[f.id] = 'Required';
      continue;
    }
    if (f.max && v.length > f.max) out[f.id] = `At most ${f.max} characters`;
    else if (f.options && !CHECKS[f.id]) out[f.id] = f.options.includes(v) ? '' : 'Pick one';
    else if (CHECKS[f.id]) out[f.id] = CHECKS[f.id](v);
    if (!out[f.id]) delete out[f.id];
  }
  if (!out.gstin && !out.pan && m.gstin.slice(2, 12) !== m.pan) out.pan = 'This PAN is not the one inside your GSTIN';
  if (!out.gstin && !out.state && stateOfGstin(m.gstin)?.name !== gstState(m.state)?.name)
    out.state = 'Your GSTIN is registered in another state';
  return out;
}
