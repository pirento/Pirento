// Daily reconciliation: every payment Razorpay captured on an India day is matched to an order or a wallet top-up
// by its payment id, the amounts compared, and our own card/UPI payments of that day looked for at Razorpay. What
// does not match becomes a ReconItem for admin → Reconcile; finance hears once a day when there is any.
import {HOUR, callService, indiaDay, notifyStaff, razorpayConfig, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {Order} from '../models/Order.js';
import {ReconItem, ReconRun} from '../models/Recon.js';

const DAY = 24 * HOUR;
/** [from, to) of an India day as instants. */
export const dayBounds = (day) => {
  const from = new Date(Date.parse(`${day}T00:00:00+05:30`));
  return {from, to: new Date(from.getTime() + DAY)};
};

/**
 * Pure matching, for the test: Razorpay's captured payments against our orders and top-ups (each {paymentId,
 * amount, orderNo?, topupId?, paidAt}). Returns the matched totals and the problems.
 */
export function matchPayments(payments, ours, {from, to}) {
  const byId = new Map(ours.map((o) => [o.paymentId, o]));
  const seen = new Set();
  const problems = [];
  let count = 0;
  let amount = 0;
  for (const p of payments) {
    seen.add(p.id);
    const o = byId.get(p.id);
    if (!o) problems.push({kind: 'unknown', paymentId: p.id, amount: p.amount});
    else if (o.amount !== p.amount)
      problems.push({
        kind: 'amount',
        paymentId: p.id,
        amount: p.amount,
        ours: o.amount,
        orderNo: o.orderNo,
        topupId: o.topupId,
      });
    else {
      count += 1;
      amount += p.amount;
    }
  }
  // Ours that day that Razorpay did not list (paid at the very edge of the day is looked for the next day too).
  for (const o of ours)
    if (!seen.has(o.paymentId) && o.paidAt >= from && o.paidAt < to)
      problems.push({kind: 'missing', paymentId: o.paymentId, ours: o.amount, orderNo: o.orderNo, topupId: o.topupId});
  return {
    razorpay: {count: payments.length, amount: payments.reduce((s, p) => s + p.amount, 0)},
    matched: {count, amount},
    problems,
  };
}

/** Every payment Razorpay captured in [from, to), 100 a page. */
async function capturedAt({keyId, keySecret, url}, from, to) {
  const out = [];
  for (let skip = 0; ; skip += 100) {
    const q = `from=${Math.floor(from / 1000)}&to=${Math.floor(to / 1000) - 1}&count=100&skip=${skip}`;
    const res = await fetch(`${url}/v1/payments?${q}`, {
      headers: {authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`},
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Razorpay answered ${res.status}`);
    const page = (await res.json()).items ?? [];
    out.push(...page.filter((p) => p.captured || p.status === 'captured' || p.status === 'refunded'));
    if (page.length < 100) return out;
  }
}

/** Our card/UPI payments around the day (a day either side, since a payment may land just past midnight). */
async function oursAround({from, to}) {
  const wide = {from: new Date(from.getTime() - DAY), to: new Date(to.getTime() + DAY)};
  const orders = await Order.find(
    {'payment.method': 'razorpay', paidAt: {$gte: wide.from, $lt: wide.to}},
    {orderNo: 1, amount: 1, paidAt: 1, 'payment.razorpayPaymentId': 1, 'payment.extra': 1},
  ).lean();
  const topups = await callService(config.walletUrl, '/internal/topups', {
    from: wide.from.toISOString(),
    to: wide.to.toISOString(),
  });
  return [
    ...orders
      .filter((o) => o.payment?.razorpayPaymentId)
      .map((o) => ({paymentId: o.payment.razorpayPaymentId, amount: o.amount, orderNo: o.orderNo, paidAt: o.paidAt})),
    ...topups
      .filter((t) => t.paymentId)
      .map((t) => ({paymentId: t.paymentId, amount: t.amount, topupId: t.id, paidAt: new Date(t.paidAt)})),
  ];
}

/** Claims the day (one copy runs it; a run stuck for 30 minutes may be taken again) and reconciles it. */
export async function reconcileDay(day, by = '') {
  const cfg = razorpayConfig();
  if (!cfg) return null;
  const now = new Date();
  const run = await ReconRun.findOneAndUpdate(
    {_id: day, $or: [{status: {$ne: 'running'}}, {startedAt: {$lt: new Date(now - 30 * 60_000)}}]},
    {$set: {status: 'running', startedAt: now, by, error: ''}},
    {upsert: true, new: true},
  ).catch((err) => (err.code === 11000 ? null : Promise.reject(err)));
  if (!run) return null;
  try {
    const bounds = dayBounds(day);
    const payments = await capturedAt(cfg, bounds.from, bounds.to);
    // An extra payment on a settled order is known to us too (it was refunded by itself).
    const extras = await Order.find(
      {'payment.extra': {$in: payments.map((p) => p.id)}},
      {orderNo: 1, 'payment.extra': 1},
    ).lean();
    const known = extras.flatMap((o) => o.payment.extra.map((id) => ({paymentId: id, orderNo: o.orderNo})));
    const ours = await oursAround(bounds);
    const fromExtras = known
      .filter((k) => !ours.some((o) => o.paymentId === k.paymentId))
      .map((k) => ({...k, amount: payments.find((p) => p.id === k.paymentId)?.amount, paidAt: new Date(0)}));
    const result = matchPayments(payments, [...ours, ...fromExtras], bounds);
    for (const p of result.problems)
      await ReconItem.updateOne(
        {day, kind: p.kind, paymentId: p.paymentId},
        {$setOnInsert: {day, ...p}},
        {upsert: true},
      );
    await ReconRun.updateOne(
      {_id: day},
      {$set: {status: 'done', razorpay: result.razorpay, matched: result.matched, problems: result.problems.length}},
    );
    if (result.problems.length)
      notifyStaff('payments', {
        event: 'staff.recon',
        label: `Payments of ${day}`,
        big: `${result.problems.length} not matched`,
        note: 'Razorpay and our records differ. Look in admin → Reconcile.',
        link: '/admin/reconcile',
        once: `recon-${day}`,
      });
    return result;
  } catch (err) {
    await ReconRun.updateOne({_id: day}, {$set: {status: 'failed', error: String(err.message).slice(0, 200)}});
    throw err;
  }
}

/** Yesterday (India time), once it is past 03:00 there, so late webhooks have landed. */
export async function reconcileYesterday(now = new Date()) {
  if (Number(new Date(now.getTime() + 330 * 60_000).toISOString().slice(11, 13)) < 3) return null;
  const day = indiaDay(new Date(now.getTime() - DAY));
  if (await ReconRun.exists({_id: day, status: 'done'})) return null;
  return reconcileDay(day);
}

export const startRecon = () => runEvery('reconcile', HOUR, reconcileYesterday);
