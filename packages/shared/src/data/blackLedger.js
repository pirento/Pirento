// Pirento Black's accounting heads for bank lines that no invoice or bill explains (rent, salaries, the owner's own
// money …), and the profit and loss account built from the books: sales and purchases from invoices and bills, the
// rest from headed bank lines. Shared by the browser and the black service. Money is in paise.

// `pl`: income or expense in the profit and loss account; null: a balance sheet movement (capital, loans, tax, assets,
// transfers), kept apart. `side`: the way the money goes (in, out, or either).
export const LEDGER_HEADS = {
  otherIncome: {label: 'Other income', pl: 'income', side: 'in'},
  interestIn: {label: 'Interest received', pl: 'income', side: 'in'},
  rent: {label: 'Rent', pl: 'expense', side: 'out'},
  salaries: {label: 'Salaries and wages', pl: 'expense', side: 'out'},
  power: {label: 'Electricity and water', pl: 'expense', side: 'out'},
  phone: {label: 'Phone and internet', pl: 'expense', side: 'out'},
  travel: {label: 'Travel and conveyance', pl: 'expense', side: 'out'},
  fees: {label: 'Professional fees', pl: 'expense', side: 'out'},
  bankCharges: {label: 'Bank charges', pl: 'expense', side: 'out'},
  interestOut: {label: 'Interest paid', pl: 'expense', side: 'out'},
  repairs: {label: 'Repairs and maintenance', pl: 'expense', side: 'out'},
  office: {label: 'Office expenses', pl: 'expense', side: 'out'},
  ads: {label: 'Advertising', pl: 'expense', side: 'out'},
  freight: {label: 'Freight and courier', pl: 'expense', side: 'out'},
  noBill: {label: 'Purchases without a bill', pl: 'expense', side: 'out'},
  otherExpense: {label: 'Other expenses', pl: 'expense', side: 'out'},
  capital: {label: 'Owner’s money put in', pl: null, side: 'in'},
  drawings: {label: 'Owner’s money taken out', pl: null, side: 'out'},
  loanIn: {label: 'Loan received', pl: null, side: 'in'},
  loanOut: {label: 'Loan repaid', pl: null, side: 'out'},
  tax: {label: 'Tax paid (GST, TDS, income tax)', pl: null, side: 'out'},
  asset: {label: 'Equipment, vehicle or other asset bought', pl: null, side: 'out'},
  transfer: {label: 'Between own accounts', pl: null, side: 'either'},
};

/** The heads that fit money in (amount > 0) or out. */
export const headsFor = (amount) =>
  Object.entries(LEDGER_HEADS).filter(([, h]) => h.side === 'either' || h.side === (amount > 0 ? 'in' : 'out'));

/** What is wrong with putting a bank line under a head, or null. */
export function headProblem(head, amount) {
  const h = LEDGER_HEADS[head];
  if (!h) return 'Choose a head from the list';
  if (h.side !== 'either' && h.side !== (amount > 0 ? 'in' : 'out'))
    return amount > 0 ? 'This head is for money going out' : 'This head is for money coming in';
  return null;
}

/**
 * The profit and loss account for a year. `total` is yearReport's total (sales and purchases before GST); `lines` are
 * the year's bank lines not matched to an invoice or bill [{amount, head}]. Expenses and income come from headed
 * lines; balance sheet heads are listed apart; lines without a head are counted so the person sees what is missing.
 * Figures to check, not audited accounts: stock, depreciation and dues at the year end are not in the books.
 */
export function profitAndLoss(total, lines) {
  const sum = (pl) =>
    Object.entries(LEDGER_HEADS)
      .filter(([, h]) => h.pl === pl)
      .map(([head, h]) => ({
        head,
        label: h.label,
        amount: lines.filter((l) => l.head === head).reduce((n, l) => n + Math.abs(l.amount), 0),
      }))
      .filter((r) => r.amount);
  const sales = total.out.taxable;
  const purchases = total.in.taxable;
  const income = sum('income');
  const expenses = sum('expense');
  const apart = Object.entries(LEDGER_HEADS)
    .filter(([, h]) => !h.pl)
    .map(([head, h]) => ({
      head,
      label: h.label,
      amount: lines.filter((l) => l.head === head).reduce((n, l) => n + l.amount, 0),
    }))
    .filter((r) => r.amount);
  const loose = lines.filter((l) => !LEDGER_HEADS[l.head]);
  const add = (rows) => rows.reduce((n, r) => n + r.amount, 0);
  const gross = sales - purchases;
  return {
    sales,
    purchases,
    gross,
    income,
    expenses,
    net: gross + add(income) - add(expenses),
    apart,
    loose: {
      count: loose.length,
      in: add(loose.filter((l) => l.amount > 0)),
      out: -add(loose.filter((l) => l.amount < 0)),
    },
  };
}
