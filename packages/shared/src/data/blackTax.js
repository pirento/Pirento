// Pirento Black income tax: an individual's tax for one year in both regimes, worked out the way the return's
// computation does it (heads of income, set-off, Chapter VI-A deductions, slab and special rates, the 87A rebate with
// marginal relief, surcharge with marginal relief, 4% cess, rounding under 288A/288B), less taxes already paid, and the
// ITR form that fits. Shared by the browser and the black service. Inputs and outputs in paise; worked in rupees.

// shortcut: rules of the Finance Act 2025 (new-regime slabs, ₹60,000 rebate to ₹12 lakh) as carried into the
// Income-tax Act 2025 for tax year 2026-27, checked on TAX_CHECKED; no interest under 234A/B/C, no carried-forward
// losses, no clubbing or agricultural income. Read them again after every Budget.
export const TAX_CHECKED = '2026-12-06';

const LAKH = 100_000;
const INF = Infinity;

export const TAX_RULES = {
  new: {
    slabs: {
      all: [
        [4 * LAKH, 0],
        [8 * LAKH, 5],
        [12 * LAKH, 10],
        [16 * LAKH, 15],
        [20 * LAKH, 20],
        [24 * LAKH, 25],
        [INF, 30],
      ],
    },
    standard: 75_000,
    rebate: {upto: 12 * LAKH, most: 60_000},
    surchargeCap: 25,
  },
  old: {
    slabs: {
      below60: [
        [2.5 * LAKH, 0],
        [5 * LAKH, 5],
        [10 * LAKH, 20],
        [INF, 30],
      ],
      senior: [
        [3 * LAKH, 0],
        [5 * LAKH, 5],
        [10 * LAKH, 20],
        [INF, 30],
      ],
      super: [
        [5 * LAKH, 0],
        [10 * LAKH, 20],
        [INF, 30],
      ],
    },
    standard: 50_000,
    rebate: {upto: 5 * LAKH, most: 12_500},
    surchargeCap: 37,
  },
  surcharge: [
    [50 * LAKH, 10],
    [100 * LAKH, 15],
    [200 * LAKH, 25],
    [500 * LAKH, 37],
  ],
  specialSurchargeCap: 15, // on 111A / 112A gains
  cess: 4,
  stcg111A: 20,
  ltcg112A: 12.5,
  ltcg112AFree: 1.25 * LAKH,
  ltcgOther: 12.5,
  caps: {
    c80C: 1.5 * LAKH,
    ccd1B: 50_000,
    d80D: LAKH,
    tta: 10_000,
    ttb: 50_000,
    selfHome: 2 * LAKH,
    profTax: 2_500,
    hpLoss: 2 * LAKH,
  },
  formLimit: 50 * LAKH, // ITR-1 and ITR-4
};

// Every input the computation reads, in paise (0 when not given). Ages: below60 | senior (60-79) | super (80+).
export const TAX_INPUTS = [
  'salary',
  'hraExempt',
  'profTax',
  'rent',
  'homeLoanInterest',
  'business',
  'otherSources',
  'savingsInterest',
  'stcg111A',
  'stcgOther',
  'ltcg112A',
  'ltcgOther',
  'c80C',
  'ccd1B',
  'ccd2',
  'd80D',
  'otherDeductions',
  'tds',
  'advanceTax',
  'selfAssessment',
];

const rupees = (p) => Math.max(0, Math.round((Number(p) || 0) / 100));
const round10 = (r) => Math.round(r / 10) * 10;

function slabTax(income, slabs) {
  let tax = 0;
  let from = 0;
  for (const [upto, rate] of slabs) {
    if (income > from) tax += ((Math.min(income, upto) - from) * rate) / 100;
    from = upto;
  }
  return tax;
}

const surchargeRate = (income, cap) =>
  TAX_RULES.surcharge.reduce((r, [over, rate]) => (income > over ? Math.min(rate, cap) : r), 0);

/** Tax before cess on a split of income: slab tax, special-rate tax, the 87A rebate and surcharge (no relief). */
function charge(regime, slabs, normal, special, resident) {
  const R = TAX_RULES;
  const rule = R[regime];
  const total = normal + special.stcg111A + special.ltcg112A + special.ltcgOther;
  const onSlab = slabTax(normal, slabs);
  const on111A = (special.stcg111A * R.stcg111A) / 100;
  const onSpecial =
    on111A +
    (Math.max(0, special.ltcg112A - R.ltcg112AFree) * R.ltcg112A) / 100 +
    (special.ltcgOther * R.ltcgOther) / 100;
  // 87A: in the new regime against slab tax only; in the old one also against 111A, never against 112A.
  let rebate = 0;
  if (resident && total <= rule.rebate.upto)
    rebate = Math.min(rule.rebate.most, regime === 'new' ? onSlab : onSlab + on111A);
  const slabLeft = Math.max(0, onSlab - rebate);
  const specialLeft = onSpecial - Math.max(0, rebate - onSlab);
  // Surcharge: capital gains at special rates at most 15%, the rest at the regime's cap.
  const rate = surchargeRate(total, rule.surchargeCap);
  const surcharge = (slabLeft * rate) / 100 + (specialLeft * Math.min(rate, R.specialSurchargeCap)) / 100;
  return {total, onSlab, onSpecial, rebate, tax: slabLeft + specialLeft, surcharge};
}

/** The same split with `less` taken off: from normal income first, then the gains taxed lowest. */
function lessBy(normal, special, less) {
  const s = {...special};
  let left = less;
  const n = Math.max(0, normal - left);
  left -= normal - n;
  for (const k of ['ltcgOther', 'ltcg112A', 'stcg111A']) {
    const cut = Math.min(left, s[k]);
    s[k] -= cut;
    left -= cut;
  }
  return [n, s];
}

/** One regime's computation. `input` in paise; returns rupees inside, paise outside. */
function regimeTax(regime, input) {
  const R = TAX_RULES;
  const rule = R[regime];
  const c = R.caps;
  const x = Object.fromEntries(TAX_INPUTS.map((k) => [k, rupees(input[k])]));
  const resident = input.resident !== false;
  const age = TAX_RULES.old.slabs[input.age] ? input.age : 'below60';
  const slabs = regime === 'new' ? rule.slabs.all : rule.slabs[age];
  const old = regime === 'old';

  // Salary: standard deduction (never above the salary); HRA and professional tax only in the old regime.
  const std = x.salary ? Math.min(rule.standard, x.salary) : 0;
  const salary = Math.max(0, x.salary - std - (old ? x.hraExempt + Math.min(x.profTax, c.profTax) : 0));

  // House property: a let-out house is rent less 30% less interest; a self-occupied one only takes interest (old
  // regime, up to ₹2 lakh). A loss sets off against other heads up to ₹2 lakh in the old regime, not at all in the new.
  let house;
  if (x.rent) house = Math.round(x.rent * 0.7) - x.homeLoanInterest;
  else house = old ? -Math.min(x.homeLoanInterest, c.selfHome) : 0;
  if (house < 0) house = old ? Math.max(house, -c.hpLoss) : 0;

  const others = x.otherSources + x.savingsInterest;
  const gross = Math.max(0, salary + house + x.business + others + x.stcgOther);

  // Chapter VI-A: only 80CCD(2) (employer's NPS) in the new regime; never against special-rate gains.
  const ded = old
    ? Math.min(x.c80C, c.c80C) +
      Math.min(x.ccd1B, c.ccd1B) +
      Math.min(x.d80D, c.d80D) +
      Math.min(x.savingsInterest, age === 'below60' ? c.tta : c.ttb) +
      x.otherDeductions +
      x.ccd2
    : x.ccd2;
  const deductions = Math.min(ded, gross);
  let normal = gross - deductions;

  // A resident with normal income below the basic exemption uses the rest against 111A, then 112A, then other LTCG.
  const special = {stcg111A: x.stcg111A, ltcg112A: x.ltcg112A, ltcgOther: x.ltcgOther};
  if (resident) {
    let left = Math.max(0, slabs[0][0] - normal);
    for (const k of ['stcg111A', 'ltcg112A', 'ltcgOther']) {
      const used = Math.min(left, special[k]);
      special[k] -= used;
      left -= used;
    }
  }
  const totalIncome = round10(normal + x.stcg111A + x.ltcg112A + x.ltcgOther);
  normal = Math.max(0, normal);

  const base = charge(regime, slabs, normal, special, resident);
  let taxed = base.tax + base.surcharge;
  let relief = 0;
  // Marginal relief for the new regime's rebate: just above ₹12 lakh, tax never exceeds the income above it.
  if (regime === 'new' && resident && base.total > rule.rebate.upto) {
    const r = Math.max(0, base.tax - (base.total - rule.rebate.upto));
    relief += r;
    taxed -= r;
  }
  // Marginal relief on surcharge: tax with surcharge never exceeds the tax at the highest threshold crossed plus the
  // income above it.
  const over = TAX_RULES.surcharge.map(([t]) => t).findLast((t) => base.total > t);
  if (over && base.surcharge > 0) {
    const above = base.total - over;
    const at = charge(regime, slabs, ...lessBy(normal, special, above), resident);
    const most = at.tax + at.surcharge + above;
    if (taxed > most) {
      relief += taxed - most;
      taxed = most;
    }
  }
  const cess = (taxed * R.cess) / 100;
  const due = round10(taxed + cess);
  const paid = x.tds + x.advanceTax + x.selfAssessment;
  const p = (r) => Math.round(r) * 100;
  return {
    regime,
    salary: p(salary),
    standard: p(std),
    house: p(house),
    gross: p(gross + x.stcg111A + x.ltcg112A + x.ltcgOther),
    deductions: p(deductions),
    totalIncome: p(totalIncome),
    slabTax: p(base.onSlab),
    specialTax: p(base.onSpecial),
    rebate: p(base.rebate),
    surcharge: p(base.surcharge),
    relief: p(relief),
    cess: p(cess),
    tax: p(due),
    paid: p(paid),
    balance: p(due - paid), // above 0: to pay; below 0: refund
  };
}

/** The ITR form that fits, from what was given; null when none of the simple rules settles it. */
export function itrForm(input, totalIncome) {
  const resident = input.resident !== false;
  const has = (k) => Number(input[k]) > 0;
  const small = totalIncome <= TAX_RULES.formLimit * 100;
  const gainsBeyond =
    has('stcg111A') || has('stcgOther') || has('ltcgOther') || Number(input.ltcg112A) > TAX_RULES.ltcg112AFree * 100;
  if (has('business')) {
    if (input.presumptive && resident && small && !gainsBeyond) return 'ITR-4';
    return 'ITR-3';
  }
  if (resident && small && !gainsBeyond) return 'ITR-1';
  return 'ITR-2';
}

/** Both regimes side by side, which costs less, and the form. */
export function incomeTax(input) {
  const neu = regimeTax('new', input);
  const old = regimeTax('old', input);
  const better = old.tax < neu.tax ? 'old' : 'new';
  return {
    new: neu,
    old,
    better,
    saves: Math.abs(neu.tax - old.tax),
    form: itrForm(input, Math.max(neu.totalIncome, old.totalIncome)),
  };
}
