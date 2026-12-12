// Razorpay disputes from the payments webhook: each event updates one Dispute (upserted by its id), finds the order
// or wallet top-up the payment was for, and tells finance. An hourly job warns once when an open one is due in 2 days.
// shortcut: dispute fields as in Razorpay's docs (payload.dispute.entity), confirm on the sandbox before launch.
import {HOUR, callService, notifyStaff, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {Dispute} from '../models/Dispute.js';
import {Order} from '../models/Order.js';

const OPEN = ['open', 'under_review', 'action_required'];
const inr = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;

/** Where a disputed payment came from: an order, else a wallet top-up, else nothing we know. */
async function sourceOf(paymentId) {
  const order = await Order.findOne(
    {$or: [{'payment.razorpayPaymentId': paymentId}, {'payment.extra': paymentId}]},
    {orderNo: 1, userId: 1},
  ).lean();
  if (order) return {orderId: String(order._id), orderNo: order.orderNo, userId: order.userId};
  const [topup] = await callService(config.walletUrl, '/internal/topups', {paymentId}).catch(() => []);
  return topup ? {topupId: topup.id, userId: topup.userId} : {};
}

export async function recordDispute(event, d) {
  if (!d?.id || !d.payment_id) return null;
  const known = await Dispute.exists({_id: d.id});
  const status = event === 'payment.dispute.action_required' ? 'action_required' : d.status;
  const doc = await Dispute.findByIdAndUpdate(
    d.id,
    {
      $set: {
        paymentId: d.payment_id,
        amount: d.amount,
        deducted: d.amount_deducted ?? 0,
        reason: [d.reason_code, d.reason_description].filter(Boolean).join(': ').slice(0, 300),
        phase: d.phase,
        status,
        ...(d.respond_by && {respondBy: new Date(d.respond_by * 1000)}),
        ...(!known && (await sourceOf(d.payment_id))),
      },
      $push: {events: {event}},
    },
    {upsert: true, new: true},
  ).lean();
  notifyStaff('payments', {
    event: 'staff.dispute',
    label: doc.orderNo ? `Order #${doc.orderNo}` : doc.topupId ? 'Wallet top-up' : 'Payment',
    big: `Dispute ${status.replace('_', ' ')}: ${inr(doc.amount)}`,
    note: `${doc.reason || doc.phase || ''}${doc.respondBy && OPEN.includes(status) ? ` Answer by ${doc.respondBy.toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata'})} in Razorpay.` : ''}`.trim(),
    link: '/admin/disputes',
    once: `dispute-${doc._id}-${status}`,
  });
  return doc;
}

/** Open disputes due within two days: finance is told once each. */
export async function warnDisputes(now = new Date()) {
  const due = await Dispute.find({
    status: {$in: OPEN},
    respondBy: {$gt: now, $lte: new Date(now.getTime() + 48 * HOUR)},
  }).lean();
  for (const d of due)
    notifyStaff('payments', {
      event: 'staff.dispute',
      label: d.orderNo ? `Order #${d.orderNo}` : 'Payment',
      big: `Dispute due in 2 days: ${inr(d.amount)}`,
      note: 'Send the evidence in Razorpay’s dashboard; admin → Disputes gives the order’s record as a PDF.',
      link: '/admin/disputes',
      once: `dispute-due-${d._id}`,
    });
  return due.length;
}

export const startDisputeJobs = () => runEvery('disputes due', HOUR, warnDisputes);
