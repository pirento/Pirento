// Pirento Black ITR help, shared by the browser and tests: the least income a small business or professional may
// show under presumptive taxation (44AD / 44ADA of the 1961 Act, Section 58 of the Income-tax Act 2025 from tax year
// 2026-27), counted from the year's sales in their books. Money is in paise. Tax itself is worked out by our team or
// the portal; filing straight through an ERI is Expected.

// shortcut: rates and limits as of the Finance Act 2023 (unchanged in the 2025 Act's Section 58), checked on
// PRESUMPTIVE_CHECKED; read them again after every Budget.
export const PRESUMPTIVE_CHECKED = '2026-12-06';
export const PRESUMPTIVE = {
  business: {section: '44AD', cashRate: 8, digitalRate: 6, limit: 2_00_00_000_00, lowCashLimit: 3_00_00_000_00},
  profession: {section: '44ADA', cashRate: 50, digitalRate: 50, limit: 50_00_000_00, lowCashLimit: 75_00_000_00},
};

/** Receipts and cash in paise; kind 'business' | 'profession'. Returns {least, limit, within, digital}. */
export function presumptive({receipts, cash, kind}) {
  const r = PRESUMPTIVE[kind];
  const c = Math.min(Math.max(cash, 0), receipts);
  const digital = receipts - c;
  // The higher limit holds only while cash is at most 5% of receipts.
  const limit = c <= receipts * 0.05 ? r.lowCashLimit : r.limit;
  const least = Math.round((digital * r.digitalRate + c * r.cashRate) / 100);
  return {least, limit, within: receipts <= limit, digital};
}
