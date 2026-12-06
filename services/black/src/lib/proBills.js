// Professionals' daily bills. After an India day ends, its charged work becomes one bill per professional; the bill is
// taken from their wallet (ref black-pro-<id>, a wallet sale, so it is invoiced), and when the wallet is short from
// their bank through the eNACH mandate: the bank's money lands in the wallet first and the bill is then debited
// from it. An unpaid bill holds the professional (no new charged work) until it is paid; it is tried again daily.
// Every step is claimed by a conditional update, since every copy of the service runs these jobs.
import {indiaDay, nextSeq} from '@pirento/shared/server';
import {mandateOn} from '../config.js';
import {Pro} from '../models/Pro.js';
import {ProBill} from '../models/ProBill.js';
import {ProMandate} from '../models/ProMandate.js';
import {Usage} from '../models/Usage.js';
import {debitMandate, debitStatus} from './digio.js';
import {billNews} from './notices.js';
import {credit, debit} from './wallet.js';

const DAY = 86_400_000;
const LOCK = 10 * 60_000;
const free = (now) => ({$or: [{lockUntil: null}, {lockUntil: {$lt: now}}]});
const rupees = (p) => `₹${(p / 100).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;

/** Makes the bills of every day that has ended, tagging their work; safe to run again or on many copies. */
export async function makeBills(now = new Date()) {
  const groups = await Usage.aggregate([
    {$match: {billId: null, day: {$lt: indiaDay(now)}}},
    {$group: {_id: {proId: '$proId', day: '$day'}}},
    {$limit: 500},
  ]);
  for (const {_id: g} of groups) {
    let bill = await ProBill.findOne(g);
    if (!bill) {
      try {
        bill = await ProBill.create({...g, no: await nextSeq('black-pro-bill'), total: 0, count: 0});
      } catch (err) {
        if (err.code !== 11000) throw err;
        bill = await ProBill.findOne(g);
      }
    }
    await Usage.updateMany({...g, billId: null}, {$set: {billId: String(bill._id)}});
    const [sum] = await Usage.aggregate([
      {$match: {billId: String(bill._id)}},
      {$group: {_id: null, total: {$sum: '$amount'}, count: {$sum: 1}}},
    ]);
    // Only an open bill's figures move; one already being taken keeps what it is taking.
    await ProBill.updateOne({_id: bill._id, status: 'open', tries: 0}, {$set: {total: sum.total, count: sum.count}});
  }
}

async function paid(bill, via) {
  const won = await ProBill.findOneAndUpdate(
    {_id: bill._id, status: {$ne: 'paid'}},
    {$set: {status: 'paid', via, paidAt: new Date(), lockUntil: null}, $unset: {reason: 1}},
    {new: true},
  );
  if (!won) return;
  if (!(await ProBill.exists({proId: won.proId, status: {$in: ['failed', 'collecting']}})))
    await Pro.updateOne({_id: won.proId}, {$set: {held: false}});
  billNews(
    won,
    'Paid',
    `${rupees(won.total)} for ${won.count} piece${won.count === 1 ? '' : 's'} of work on ${won.day}.`,
  );
}

async function unpaid(bill, reason, now) {
  await ProBill.updateOne(
    {_id: bill._id, status: {$ne: 'paid'}},
    {$set: {status: 'failed', reason, lockUntil: null, nextTryAt: new Date(+now + DAY)}, $unset: {mandateDebitId: 1}},
  );
  await Pro.updateOne({_id: bill.proId}, {$set: {held: true}});
  billNews(bill, 'Not paid', `${rupees(bill.total)}: ${reason} Work for clients waits until it is paid.`);
}

const note = (bill) => `Pirento Black · bill #${bill.no} for ${bill.day}`;

/** One try: the wallet, else the bank through the mandate, else held and tried tomorrow. `walletOnly` for Pay now. */
export async function collectBill(bill, now = new Date(), {walletOnly = false} = {}) {
  const held = await ProBill.findOneAndUpdate(
    {_id: bill._id, status: {$in: ['open', 'failed']}, ...free(now)},
    {$set: {lockUntil: new Date(+now + LOCK)}, $inc: {tries: 1}},
    {new: true},
  );
  if (!held) return 'busy';
  if (!held.total) return (await paid(held, 'none'), 'paid');
  try {
    await debit(held.proId, held.total, `black-pro-${held._id}`, note(held));
    await paid(held, 'wallet');
    return 'paid';
  } catch (err) {
    if (err.code !== 'INSUFFICIENT_BALANCE') {
      await ProBill.updateOne({_id: held._id}, {$set: {lockUntil: null}});
      throw err;
    }
  }
  const mandate = !walletOnly && mandateOn() && (await ProMandate.findOne({_id: held.proId, status: 'active'}).lean());
  if (mandate && held.total <= mandate.maxAmount) {
    const r = await debitMandate({umrn: mandate.umrn, amount: held.total, ref: `black-pro-${held._id}-${held.tries}`});
    await ProBill.updateOne(
      {_id: held._id},
      {$set: {status: 'collecting', via: 'mandate', mandateDebitId: r.id, lockUntil: null}},
    );
    return 'collecting';
  }
  if (walletOnly) {
    await ProBill.updateOne({_id: held._id}, {$set: {lockUntil: null}});
    return 'short';
  }
  await unpaid(held, mandate ? 'The bill is above your bank auto-pay limit.' : 'Your wallet balance was too low.', now);
  return 'short';
}

/** A bank debit that settled tops up the wallet, then the bill is taken from it; one that failed holds them. */
async function followDebit(bill, now) {
  const state = await debitStatus(bill.mandateDebitId);
  if (state === 'paid') {
    await credit(bill.proId, bill.total, `black-pro-${bill._id}:in`, `${note(bill)} (from your bank)`);
    await debit(bill.proId, bill.total, `black-pro-${bill._id}`, note(bill));
    return paid(bill, 'mandate');
  }
  if (state === 'failed') await unpaid(bill, 'Your bank did not pay the auto-debit.', now);
}

/** The hourly job. */
export async function runBilling(now = new Date()) {
  await makeBills(now);
  const due = await ProBill.find({
    status: {$in: ['open', 'failed']},
    $and: [free(now), {$or: [{nextTryAt: null}, {nextTryAt: {$lte: now}}]}],
  })
    .limit(200)
    .lean();
  for (const b of due) await collectBill(b, now).catch((err) => console.error('black pro bill', b.no, err.message));
  for (const b of await ProBill.find({status: 'collecting'}).limit(200).lean()) {
    await followDebit(b, now).catch((err) => console.error('black pro debit', b.no, err.message));
  }
}
