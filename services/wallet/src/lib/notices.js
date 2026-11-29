// Every notice the wallet sends, worded once: money in by card or UPI, money out for a plan, credits or a place,
// withdrawals sent or returned, and the finance team's queue. None of these ever fails the caller.
import {clearStaffNotices, notify, notifyStaff} from '@pirento/shared/server';

export const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;

const toPerson = (userId, row) => notify(userId, {brand: 'Pirento', link: '/wallet', label: 'Wallet', ...row});

/** A top-up landed. The browser and the webhook may both credit it; the notice goes once per Razorpay order. */
export const toppedUp = (userId, amount, balance, ref) =>
  toPerson(userId, {
    event: 'wallet.topup',
    big: `${rupees(amount)} added`,
    note: `By card or UPI. Balance ${rupees(balance)}.`,
    once: ref,
  });

// Wallet payments that have no notice of their own elsewhere (an order payment says "Paid" with its invoice).
const PAID_FOR = ['ai-plan-', 'intern-program-', 'partner-plan-']; // Green says its own (green.trade)

/** Money left the wallet for a plan or an Intern place: told once per ledger ref. */
export function paidFromWallet(userId, amount, note, ref) {
  if (!PAID_FOR.some((p) => ref.startsWith(p))) return;
  toPerson(userId, {event: 'wallet.debit', big: `${rupees(amount)} paid`, note: `${note}.`, once: `paid-${ref}`});
}

export const withdrawalSent = (w, utr) =>
  toPerson(w.userId, {
    event: 'withdrawal.update',
    label: 'Withdrawal',
    big: 'Sent',
    note: `We sent ${rupees(w.amount)} to ${w.upi ?? 'your account'}.${utr ? ` Bank reference (UTR): ${utr}.` : ''}`,
  });

export const withdrawalReturned = (w, reason) =>
  toPerson(w.userId, {
    event: 'withdrawal.update',
    label: 'Withdrawal',
    big: 'Returned to your wallet',
    note: `We could not send it: ${reason}. The amount is back in your wallet.`,
  });

// ── Finance ──

export const withdrawalAsked = (w) =>
  notifyStaff('payments', {
    event: 'staff.withdrawal',
    label: 'Withdrawal',
    big: rupees(w.amount),
    note: `To ${w.upi}.`,
    link: '/admin/withdrawals',
    key: `wd-${w.id ?? w._id}`,
  });

/** Someone took it (sent, or turned down): out of finance's bells. */
export const withdrawalTaken = (id) => clearStaffNotices(`wd-${id}`);

export const payoutReturned = (w, reason) =>
  notifyStaff('payments', {
    event: 'staff.money-failed',
    label: 'Withdrawal',
    big: 'Payout returned',
    note: `${rupees(w.amount)} to ${w.upi}: ${reason}. The money is back in their wallet.`,
    link: '/admin/withdrawals',
  });
