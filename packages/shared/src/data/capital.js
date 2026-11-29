// Pirento Capital's rules, shared by the capital service and the web app: the Pirento credit score, the five risk
// stages, the limit that grows with a person's history, how risky one amount is, fees, and masked details.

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
  esignAbove: 2500000, // ₹25,000: bills and loans above this are Aadhaar eSigned and e-stamped; below, the Bharat ID PIN
  insuranceAbove: 5000000, // ₹50,000: entries and loans that take the used amount above this need verified insurance
  defaultAfterDays: 7, // unpaid this many days after the due date: a default
  maxLimit: 50000000, // ₹5,00,000
  // The starting limit for each stage, before history adds to it.
  stageLimits: [2500000, 1500000, 700000, 200000, 0],
};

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
    return {score: 300, stage: 5, limit: 0, factors};
  }
  const stage = RISK_STAGES.find((s) => score >= s.min).stage;
  // No fixed amount: the stage's start grows 10% for each bill paid on time (up to double) plus a fifth of what came
  // into the wallet in 90 days, never above the team's maximum.
  const base = settings.stageLimits[stage - 1] ?? 0;
  const limit = base ? Math.min(settings.maxLimit, Math.round(base * Math.min(2, 1 + onTime * 0.1) + in90 / 5)) : 0;
  return {score, stage, limit, factors};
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
