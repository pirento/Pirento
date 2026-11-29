// Collecting due bills: wallet first, the bank through the eNACH mandate when the wallet is short, the payee paid
// minus Pirento's fee, and a default (with the Bharat ID suspended) when it stays unpaid past the team's days.
// Every step is claimed by a conditional update, since every copy of the service runs these jobs.
import {callService} from '@pirento/shared/server';
import {config, mandateOn} from '../config.js';
import {Bill} from '../models/Bill.js';
import {Loan} from '../models/Loan.js';
import {Mandate} from '../models/Mandate.js';
import {Profile} from '../models/Profile.js';
import {settings} from '../models/Settings.js';
import {debitMandate, debitStatus} from './digio.js';
import {credit, debit, transfer} from './money.js';
import {billDueSoon, billFailed, billPaid, defaulted, payeeDefault, payeePaid, toTeam} from './notices.js';
import {giveBack, refresh} from './profile.js';

const DAY = 86_400_000;
const LOCK = 10 * 60_000;
const UNPAID = ['open', 'signed'];

/** Whether a bill unpaid at `now` has passed the team's days and is now a default. */
export const pastDefault = (bill, defaultAfterDays, now = new Date()) =>
  UNPAID.includes(bill.status) && now - new Date(bill.dueAt) > defaultAfterDays * DAY;

const free = (now) => ({$or: [{lockUntil: null}, {lockUntil: {$lt: now}}]});
const unlock = (bill, extra = {}) => Bill.updateOne({_id: bill._id}, {$set: {lockUntil: null, ...extra}});

/** Marks a collected bill paid (once), pays the fee, gives the limit back, lifts a Capital hold, tells both sides. */
async function settle(bill, via) {
  const won = await Bill.findOneAndUpdate(
    {_id: bill._id, status: {$in: [...UNPAID, 'collecting', 'defaulted']}},
    {$set: {status: 'paid', paidAt: new Date(), via, lockUntil: null, payeePaid: true}},
    {new: true},
  );
  if (!won) return;
  if (won.fee) {
    await debit(won.payeeId, won.fee, `capital-fee-${won._id}`, `Pirento Capital fee · bill #${won.no}`).catch((err) =>
      toTeam('Fee not taken', `Bill #${won.no}: ${err.message}`),
    );
  }
  await giveBack(won.customerId, won.total);
  if (won.loanId) await Loan.updateOne({_id: won.loanId}, {$set: {status: 'paid'}});
  if (won.defaultedAt) {
    await Profile.updateOne(
      {userId: won.customerId, 'lastDefault.billNo': won.no},
      {$set: {'lastDefault.repaidAt': new Date()}},
    );
    if (!(await Bill.exists({customerId: won.customerId, status: 'defaulted'}))) {
      await callService(config.identityUrl, '/internal/capital-hold', {
        userId: won.customerId,
        action: 'restore',
        reason: `Pirento Capital bill #${won.no} paid`,
      }).catch((err) => console.error('capital restore', won.no, err.message));
    }
  }
  refresh(won.customerId).catch(() => {});
  billPaid(won);
  payeePaid(won, won.total - won.fee);
}

/** One try at a bill: the wallet, else the mandate, else a notice and another try tomorrow. */
export async function collectOne(bill, now = new Date()) {
  const held = await Bill.findOneAndUpdate(
    {_id: bill._id, status: {$in: [...UNPAID, 'defaulted']}, ...free(now)},
    {$set: {lockUntil: new Date(now.getTime() + LOCK)}, $inc: {tries: 1}},
    {new: true},
  );
  if (!held) return 'busy';
  const note = `Pirento Capital ${held.kind === 'p2p' ? 'P2P udhar' : 'bill'} #${held.no}`;
  try {
    await transfer(held.customerId, held.payeeId, held.total, `capital-bill-${held._id}`, note);
    await settle(held, 'wallet');
    return 'paid';
  } catch (err) {
    if (err.code !== 'INSUFFICIENT_BALANCE') {
      await unlock(held);
      throw err;
    }
  }
  const mandate = mandateOn() && (await Mandate.findOne({userId: held.customerId, status: 'active'}).lean());
  if (mandate && held.total <= mandate.maxAmount) {
    const r = await debitMandate({
      umrn: mandate.umrn,
      amount: held.total,
      ref: `capital-bill-${held._id}-${held.tries}`,
    });
    await unlock(held, {status: 'collecting', via: 'mandate', mandateDebitId: r.id});
    return 'collecting';
  }
  await unlock(held, {nextTryAt: new Date(now.getTime() + DAY)});
  if (held.status !== 'defaulted') billFailed(held, 'Your wallet balance was too low.');
  return 'short';
}

/** A bank debit that settled pays the payee from Pirento's collection; one that failed goes back to waiting. */
async function followDebit(bill, now) {
  const state = await debitStatus(bill.mandateDebitId);
  if (state === 'paid') {
    await credit(
      bill.payeeId,
      bill.total,
      `capital-bill-${bill._id}:in`,
      `Pirento Capital bill #${bill.no} (from the bank)`,
    );
    return settle(bill, 'mandate');
  }
  if (state === 'failed') {
    const back = await Bill.findOneAndUpdate(
      {_id: bill._id, status: 'collecting'},
      {
        $set: {status: bill.sign?.at ? 'signed' : 'open', nextTryAt: new Date(now.getTime() + DAY)},
        $unset: {mandateDebitId: 1},
      },
      {new: true},
    );
    if (back) billFailed(back, 'Your bank did not pay the auto-debit.');
  }
}

/** Unpaid past the team's days: a default. The Bharat ID is suspended and the profile shows it until it is paid. */
async function markDefault(bill, now) {
  const won = await Bill.findOneAndUpdate(
    {_id: bill._id, status: {$in: UNPAID}},
    {$set: {status: 'defaulted', defaultedAt: now}},
    {new: true},
  );
  if (!won) return;
  await Profile.updateOne(
    {userId: won.customerId},
    {$set: {lastDefault: {billNo: won.no, amount: won.total, at: won.dueAt}}},
    {upsert: true},
  );
  if (won.loanId) await Loan.updateOne({_id: won.loanId}, {$set: {status: 'defaulted'}});
  await callService(config.identityUrl, '/internal/capital-hold', {
    userId: won.customerId,
    action: 'suspend',
    reason: `Pirento Capital bill #${won.no} unpaid`,
  }).catch((err) => console.error('capital hold', won.no, err.message));
  refresh(won.customerId).catch(() => {});
  defaulted(won);
  payeeDefault(won);
  toTeam('A default', `Bill #${won.no} is unpaid past the grace days.`);
}

/** The hourly job: reminders a day ahead, due bills, bank debits under way, and defaults. */
export async function runCollection(now = new Date()) {
  const s = await settings();
  const soon = await Bill.find({status: {$in: UNPAID}, dueAt: {$gt: now, $lte: new Date(now.getTime() + DAY)}}).lean();
  soon.forEach(billDueSoon);
  // Defaulted bills are tried too: the money is still taken whenever it is there.
  const due = await Bill.find({
    status: {$in: [...UNPAID, 'defaulted']},
    dueAt: {$lte: now},
    $and: [free(now), {$or: [{nextTryAt: null}, {nextTryAt: {$lte: now}}]}],
  })
    .limit(200)
    .lean();
  for (const b of due) await collectOne(b, now).catch((err) => console.error('capital collect', b.no, err.message));
  for (const b of await Bill.find({status: 'collecting'}).limit(200).lean()) {
    await followDebit(b, now).catch((err) => console.error('capital debit', b.no, err.message));
  }
  // Whatever is still unpaid past the team's days is a default, tried or not.
  const late = await Bill.find({
    status: {$in: UNPAID},
    dueAt: {$lt: new Date(now.getTime() - s.defaultAfterDays * DAY)},
  })
    .limit(200)
    .lean();
  for (const b of late) if (pastDefault(b, s.defaultAfterDays, now)) await markDefault(b, now);
}
