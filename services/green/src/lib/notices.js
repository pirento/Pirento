// Every notice Pirento Green's market sends, worded once: a buy or a sell done, credits grown and ready to claim,
// and a sell the wallet has not paid yet (to finance). None of these ever fails the caller.
import {notify, notifyStaff} from '@pirento/shared/server';
import {credits} from './credits.js';

const rupees = (paise) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
const toOwner = (userId, row) =>
  notify(userId, {brand: 'Pirento Green', label: 'Carbon market', link: '/green/dashboard/market', ...row});

export const bought = (t) =>
  toOwner(t.userId, {
    event: 'green.trade',
    big: `Bought ${credits(t.units)} credits`,
    note: `${rupees(t.amount)} from your wallet.`,
  });

export const sold = (t) =>
  toOwner(t.userId, {
    event: 'green.trade',
    big: `Sold ${credits(t.units)} credits`,
    note: `${rupees(t.amount)} to your wallet.`,
    once: `green-sold-${t._id}`,
  });

export const readyToClaim = (userId, units, month) =>
  toOwner(userId, {
    event: 'green.claimable',
    label: 'My trees',
    big: `${credits(units)} credits to claim`,
    note: 'Your trees grew carbon credits. Claim them in My trees to hold or sell them.',
    link: '/green/dashboard/trees',
    once: `green-claimable-${userId}-${month}`,
  });

/** The wallet did not take a sell's credit: finance hears once a day per trade; it is retried on each visit. */
export const sellOwed = (t, reason) =>
  notifyStaff('payments', {
    event: 'staff.money-failed',
    label: 'Pirento Green',
    big: 'Sale not paid yet',
    note: `${rupees(t.amount)} for ${credits(t.units)} credits: ${reason}. It is tried again on the person's next visit.`,
    link: '/admin/green',
    once: `green-owed-${t._id}-${new Date().toISOString().slice(0, 10)}`,
  });

export const alertHit = (a, price) =>
  toOwner(a.userId, {
    event: 'green.price',
    big: `${rupees(price)} a credit`,
    note: `The price is ${a.dir === 'above' ? 'at or above' : 'at or under'} your alert of ${rupees(a.price)}.`,
    once: `green-alert-${a._id}`,
  });

export const limitDone = (o, price, failed) =>
  toOwner(o.userId, {
    event: 'green.price',
    big: failed
      ? `Limit order not traded`
      : `${o.side === 'buy' ? 'Bought' : 'Sold'} ${credits(o.units)} credits at ${rupees(price)}`,
    note: failed ? `${failed}.`.slice(0, 300) : `Your limit order of ${rupees(o.limit)} a credit traded.`,
    once: `green-limit-${o._id}`,
  });
