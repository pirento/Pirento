// The orders service's timed notices, checked every hour by every copy: "waiting on you" reminders, partner plans
// about to end, invoices going out without GST details, and the superadmins' morning summary. Each notice carries
// a `once` key, so however many copies run this, each goes once.
import {HOUR, callService, indiaDay, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {Invoice} from '../models/Invoice.js';
import {Order} from '../models/Order.js';
import {Partner} from '../models/Partner.js';
import {Shipment} from '../models/Shipment.js';
import {detailsWaiting, invoicesPlain, morningDigest, partnerPlanEnding} from './notices.js';

const DAY = 24 * HOUR;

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
  return d;
}

export function startNoticeJobs() {
  runEvery('order notices', HOUR, async () => {
    await remindWaiting();
    await remindPartners();
    await warnPlainInvoices();
    await sendDigest();
  });
}
