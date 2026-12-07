// The orders service's timed notices, checked every hour by every copy: "waiting on you" reminders, partner plans
// about to end, invoices going out without GST details, and the superadmins' morning summary. Each notice carries
// a `once` key, so however many copies run this, each goes once.
import {HEARING_REMIND_DAYS, RENEW_REMIND_DAYS, reminderDue} from '@pirento/shared';
import {HOUR, callService, indiaDay, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {checkDiy} from './diy.js';
import {sweepSaleCommissions} from './one.js';
import {remindGiftDates} from './giftox.js';
import {remindEvents, runPlans, tellAnniversaries, tellChecksDue} from './greenPlus.js';
import {CourtCase} from '../models/CourtCase.js';
import {DiyDoc} from '../models/DiyDoc.js';
import {Invoice} from '../models/Invoice.js';
import {Order} from '../models/Order.js';
import {Partner} from '../models/Partner.js';
import {Shipment} from '../models/Shipment.js';
import {
  consultSoon,
  detailsWaiting,
  hearingSoon,
  invoicesPlain,
  morningDigest,
  financeDaily,
  orderOverdue,
  partnerPlanEnding,
  renewalSoon,
} from './notices.js';

const DAY = 24 * HOUR;

/** Live orders past their due date: each claimed once by a conditional update, then the team is told. */
export async function tellOverdue(now = new Date()) {
  const late = await Order.find(
    {status: {$in: ['paid', 'in_progress']}, dueAt: {$lt: now}, overdueToldAt: {$exists: false}},
    {orderNo: 1, product: 1, serviceName: 1, dueAt: 1, assignee: 1},
  ).limit(500);
  for (const o of late) {
    const claimed = await Order.updateOne({_id: o._id, overdueToldAt: {$exists: false}}, {$set: {overdueToldAt: now}});
    if (claimed.modifiedCount) orderOverdue(o);
  }
  return late.length;
}

/** Paid orders still missing the customer's answers: a reminder a day after payment and another on day 3. */
export async function remindWaiting(now = new Date()) {
  const orders = await Order.find(
    {
      status: {$in: ['paid', 'in_progress']},
      'afterQuestions.0': {$exists: true},
      detailsAt: {$exists: false},
      paidAt: {$lte: new Date(now - DAY), $gte: new Date(now - 8 * DAY)},
    },
    {userId: 1, orderNo: 1, product: 1, serviceName: 1, paidAt: 1},
  )
    .limit(500)
    .lean();
  for (const order of orders) detailsWaiting(order, now - order.paidAt >= 3 * DAY ? 3 : 1);
  return orders.length;
}

/** Paid partner plans ending within a week. */
export async function remindPartners(now = new Date()) {
  const partners = await Partner.find({'plan.until': {$gt: now, $lte: new Date(+now + 7 * DAY)}}).lean();
  for (const p of partners) partnerPlanEnding(p);
  return partners.length;
}

/** Monday (India time) of this week, as YYYY-MM-DD: the week a weekly notice belongs to. */
export const weekOf = (now = new Date()) => {
  const day = new Date(`${indiaDay(now)}T00:00:00Z`);
  return indiaDay(new Date(+day - ((day.getUTCDay() + 6) % 7) * DAY + 330 * 60_000));
};

export async function warnPlainInvoices(now = new Date()) {
  const count = await Invoice.countDocuments({kind: 'plain', createdAt: {$gte: new Date(now - 7 * DAY)}});
  if (count) invoicesPlain(count, weekOf(now));
  return count;
}

/** From 08:00 India time: yesterday's sales and what is waiting, for the superadmins. */
export async function sendDigest(now = new Date()) {
  const india = new Date(+now + 330 * 60_000);
  if (india.getUTCHours() < 8) return null;
  const yesterday = indiaDay(new Date(+now - DAY));
  const from = new Date(`${yesterday}T00:00:00+05:30`);
  const to = new Date(+from + DAY);
  const [sold] = await Order.aggregate([
    {$match: {paidAt: {$gte: from, $lt: to}}},
    {$group: {_id: null, sales: {$sum: '$amount'}, orders: {$sum: 1}}},
  ]);
  const [unassigned, refunds, parcels, support] = await Promise.all([
    Order.countDocuments({status: {$in: ['paid', 'in_progress']}, 'assignee.id': {$exists: false}}),
    Order.countDocuments({status: 'cancelled', 'payment.method': {$exists: true}, 'payment.refunded': {$ne: true}}),
    Shipment.countDocuments({awb: {$exists: false}, status: 'created', 'review.0': {$exists: true}}),
    callService(config.supportUrl, '/internal/staff-summary', {}).catch(() => null),
  ]);
  const tickets = support?.notClosed.reduce((n, c) => n + c.count, 0);
  const d = {sales: sold?.sales ?? 0, orders: sold?.orders ?? 0, unassigned, refunds, parcels, tickets};
  morningDigest(yesterday, d);
  const [inv, cn] = await Promise.all([
    Invoice.aggregate([
      {$match: {issuedAt: {$gte: from, $lt: to}}},
      {
        $group: {
          _id: null,
          invoices: {$sum: 1},
          total: {$sum: '$amounts.total'},
          tax: {$sum: {$add: ['$amounts.cgst', '$amounts.sgst', '$amounts.igst']}},
        },
      },
    ]),
    Invoice.aggregate([
      {$match: {'creditNote.at': {$gte: from, $lt: to}}},
      {$group: {_id: null, credits: {$sum: 1}, credited: {$sum: '$amounts.total'}}},
    ]),
  ]);
  d.finance = {invoices: 0, total: 0, tax: 0, credits: 0, credited: 0, ...inv[0], ...cn[0], refunds};
  financeDaily(yesterday, d.finance);
  return d;
}

/** Pirento Legal: calls within a day (24 h and 1 h before), hearings (3 and 1 days), renewals (60, 30, 7 days). */
export async function remindLegal(now = new Date()) {
  const calls = await Order.find({
    status: {$in: ['paid', 'in_progress']},
    'consult.at': {$gt: now, $lte: new Date(+now + DAY)},
  }).lean();
  for (const o of calls) consultSoon(o, o.consult.at - now <= HOUR ? 1 : 24);
  const cases = await CourtCase.find({closed: false, nextHearing: {$gt: now, $lte: new Date(+now + 3 * DAY)}})
    .limit(1000)
    .lean();
  for (const c of cases) hearingSoon(c, reminderDue(c.nextHearing, HEARING_REMIND_DAYS, now));
  const renewals = await Order.find({renewsAt: {$gt: now, $lte: new Date(+now + 60 * DAY)}})
    .limit(1000)
    .lean();
  for (const o of renewals) renewalSoon(o, reminderDue(o.renewsAt, RENEW_REMIND_DAYS, now));
  return {calls: calls.length, cases: cases.length, renewals: renewals.length};
}

/** Do-it-yourself documents still out for signing: asks Digio again (the button does the same). */
async function checkSigning() {
  const docs = await DiyDoc.find({status: 'signing', updatedAt: {$gt: new Date(Date.now() - 30 * DAY)}}).limit(50);
  for (const d of docs) await checkDiy(d).catch((err) => console.error('diy check', d.no, err.message));
}

export function startNoticeJobs() {
  // The 1-hour call reminder needs a finer clock than the hourly notices; each reminder goes once (its key).
  runEvery('legal reminders', 10 * 60_000, () => remindLegal());
  runEvery('order notices', HOUR, async () => {
    await remindWaiting();
    await tellOverdue();
    await remindPartners();
    await warnPlainInvoices();
    await sendDigest();
    await checkSigning();
  });
  runEvery('pirento one sales', HOUR, () => sweepSaleCommissions()); // commissions on clients' wallet sales
  runEvery('gift dates', 6 * HOUR, () => remindGiftDates()); // Giftox: saved dates coming up
  runEvery('green plans', HOUR, () => runPlans()); // Green: monthly trees paid from the wallet
  runEvery('green days', HOUR, async () => {
    await tellAnniversaries();
    await remindEvents();
    await tellChecksDue();
  }); // Green: anniversaries, planting days tomorrow, survival checks due
}
