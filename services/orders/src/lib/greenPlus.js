// Pirento Green in the orders service beyond the planting record: trees given to someone (their page and SMS),
// survival counted from the team's checks, a drive's public record, monthly tree plans paid from the wallet, and the
// timed work (anniversaries, planting-day reminders, checks due).
import crypto from 'node:crypto';
import {
  GREEN_PLUS,
  anniversaryYears,
  checksDue,
  packageOf,
  pointOf,
  survivalPct,
  validateIntake,
} from '@pirento/shared';
import {indiaDay} from '@pirento/shared/server';
import {PAID_STATUSES, config} from '../config.js';
import {GreenEvent} from '../models/GreenEvent.js';
import {GreenPlan} from '../models/GreenPlan.js';
import {GreenSeat} from '../models/GreenSeat.js';
import {Order} from '../models/Order.js';
import {liveService} from './catalog.js';
import {markPaid, nextOrderNo, questionsOf} from './orders.js';
import {checksDueToTeam, eventSoon, greenAnniversary, greenGiftSent, planFailed, planPaid} from './notices.js';
import {debitForOrder} from './wallet.js';

export const PAID_GREEN = {product: 'green', status: {$in: PAID_STATUSES}};
export const PLANTED = {'fulfilment.site': {$exists: true}};
export const driveName = (name) => name.replace(/^Sponsor trees · /, '');

// ── Trees given to someone ──

/** A paid gift of trees gets its page (once, claimed on the order) and, with their mobile, an SMS with the link. */
export async function sendGreenGift(order) {
  if (order.product !== 'green' || !order.intake?.giftName) return;
  const token = crypto.randomBytes(18).toString('base64url');
  const set = await Order.findOneAndUpdate(
    {_id: order._id, 'greenGift.token': {$exists: false}},
    {$set: {greenGift: {token}}},
    {new: true},
  );
  if (!set) return;
  const mobile = order.intake.giftMobile;
  if (!mobile) return;
  await greenGiftSent(set, mobile, `${config.siteUrl}/green/gift/${token}`);
  await Order.updateOne({_id: order._id}, {$set: {'greenGift.sentAt': new Date()}});
}

/** What the person trees were planted for sees on their page: never the price or the buyer's account. */
export async function giftView(token) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(String(token))) return null;
  const order = await Order.findOne({'greenGift.token': token, ...PAID_GREEN}).lean();
  if (!order) return null;
  const f = order.fulfilment;
  const last = order.checks?.at(-1);
  return {
    name: order.intake.giftName,
    from: order.intake.giftFrom || null,
    message: order.intake.giftMessage || null,
    drive: driveName(order.serviceName),
    slug: order.serviceSlug,
    trees: order.quantity,
    planted: Boolean(f?.site),
    site: f?.site ?? null,
    plantedOn: f?.plantedOn ?? null,
    point: f ? pointOf(f) : null,
    certificate: f?.site ? `${order.serviceSlug === 'green-donate' ? 'PF' : 'PG'}-${order.orderNo}` : null,
    check: last ? {months: last.months, alive: last.alive, at: last.at} : null,
  };
}

// ── Survival ──

/** Alive and planted over orders that have a check: each order's latest check counts once. */
export function survival(orders) {
  let alive = 0;
  let planted = 0;
  let lastAt = null;
  for (const o of orders) {
    const c = o.checks?.at(-1);
    if (!c) continue;
    alive += c.alive;
    planted += o.quantity;
    if (!lastAt || c.at > lastAt) lastAt = c.at;
  }
  return {alive, planted, pct: survivalPct(alive, planted), lastAt};
}

/** A drive's public record: trees, planted, survival and its planting sites. Never a person or an amount. */
export async function driveRecord(slug) {
  const orders = await Order.find({...PAID_GREEN, serviceSlug: slug}, {quantity: 1, fulfilment: 1, checks: 1}).lean();
  const planted = orders.filter((o) => o.fulfilment?.site);
  const sites = new Map();
  for (const o of planted) {
    const key = o.fulfilment.site;
    const s = sites.get(key) ?? {site: key, trees: 0, point: pointOf(o.fulfilment), plantedOn: null};
    s.trees += o.quantity;
    if (!s.point) s.point = pointOf(o.fulfilment);
    if (o.fulfilment.plantedOn && (!s.plantedOn || o.fulfilment.plantedOn > s.plantedOn))
      s.plantedOn = o.fulfilment.plantedOn;
    sites.set(key, s);
  }
  return {
    trees: orders.reduce((n, o) => n + o.quantity, 0),
    planted: planted.reduce((n, o) => n + o.quantity, 0),
    survival: survival(planted),
    sites: [...sites.values()].sort((a, b) => b.trees - a.trees),
  };
}

// ── Monthly tree plans ──

const addMonth = (date) => {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
};

/** Checks a plan's drive, trees and answers; returns the live service, or throws a plain message. */
export async function planService(slug, trees, intake) {
  const service = await liveService(slug);
  if (!service?.price || service.product !== 'green') throw new Error('This drive is not open for trees now');
  const max = Math.min(GREEN_PLUS.planMaxTrees, service.maxQty ?? 1);
  if (trees > max) throw new Error(`Up to ${max} trees a month on this drive`);
  const {answers, error} = validateIntake(service, intake);
  if (error) throw new Error(error);
  return {service, answers};
}

/** One month of one plan: its order (made once per due date) paid from the wallet, or the failure counted. */
async function runPlan(plan) {
  const key = `${plan._id}:${plan.nextAt.toISOString().slice(0, 10)}`;
  let order = await Order.findOne({planId: key});
  try {
    if (!order) {
      const {service, answers} = await planService(plan.slug, plan.trees, plan.intake);
      const pack = packageOf(service);
      order = await Order.create({
        orderNo: await nextOrderNo(),
        userId: plan.userId,
        email: plan.email,
        product: 'green',
        serviceSlug: service.slug,
        serviceName: service.name,
        package: {id: pack.id, name: pack.name},
        quantity: plan.trees,
        amount: pack.price * 100 * plan.trees,
        intake: answers,
        ...questionsOf(service),
        planId: key,
        timeline: [{status: 'pending_payment', note: 'Placed by your monthly trees plan'}],
      });
    }
    if (order.status === 'pending_payment') {
      await debitForOrder(order);
      await markPaid(order._id, {method: 'wallet'}, 'Paid from wallet · monthly trees');
    }
    await GreenPlan.updateOne(
      {_id: plan._id},
      {
        $set: {nextAt: addMonth(plan.nextAt), failures: 0, lastOrderId: String(order._id)},
        $inc: {orders: 1},
        $unset: {lockUntil: 1},
      },
    );
    planPaid(plan, order);
  } catch (err) {
    const failures = plan.failures + 1;
    const stopped = failures >= GREEN_PLUS.planFailures;
    if (order?.status === 'pending_payment') {
      await Order.updateOne(
        {_id: order._id, status: 'pending_payment'},
        {$set: {status: 'cancelled'}, $push: {timeline: {status: 'cancelled', note: 'The wallet could not pay it'}}},
      );
    }
    await GreenPlan.updateOne(
      {_id: plan._id},
      {
        $set: {failures, nextAt: new Date(Date.now() + 86_400_000), ...(stopped && {active: false})},
        $unset: {lockUntil: 1},
      },
    );
    planFailed(plan, err.message, stopped);
  }
}

/** Every plan due now, each claimed by `lockUntil` so one copy of the service runs it. */
export async function runPlans(now = new Date()) {
  let ran = 0;
  for (;;) {
    const plan = await GreenPlan.findOneAndUpdate(
      {active: true, nextAt: {$lte: now}, $or: [{lockUntil: {$exists: false}}, {lockUntil: {$lt: now}}]},
      {$set: {lockUntil: new Date(now.getTime() + 30 * 60_000)}},
      {new: true},
    ).lean();
    if (!plan) return ran;
    await runPlan(plan);
    ran++;
  }
}

// ── Timed notices ──

/**
 * Planted trees whose day it is: one notice a year each (`once`).
 * shortcut: a regex over planting dates, fine for tens of thousands of plantings; index a month-day field past that.
 */
export async function tellAnniversaries(now = new Date()) {
  const today = indiaDay(now);
  const md = today.slice(5);
  const leap = (y) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = md === '02-28' && !leap(Number(today.slice(0, 4))) ? ['02-28', '02-29'] : [md];
  const orders = await Order.find(
    {...PAID_GREEN, 'fulfilment.plantedOn': {$regex: `-(${days.join('|')})$`}},
    {userId: 1, orderNo: 1, product: 1, serviceName: 1, quantity: 1, fulfilment: 1},
  ).lean();
  let told = 0;
  for (const o of orders) {
    const years = anniversaryYears(o.fulfilment.plantedOn, today);
    if (years) {
      greenAnniversary(o, years);
      told++;
    }
  }
  return told;
}

/** Everyone with a seat at a planting day in the next 24 hours hears once. */
export async function remindEvents(now = new Date()) {
  const events = await GreenEvent.find({
    cancelled: false,
    at: {$gt: now, $lte: new Date(now.getTime() + 24 * 3600_000)},
  }).lean();
  let told = 0;
  for (const e of events) {
    const when = new Date(e.at).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
    for (const seat of await GreenSeat.find({eventId: String(e._id)}).lean()) {
      eventSoon(seat, e, when);
      told++;
    }
  }
  return told;
}

/**
 * Plantings with a survival check due (its month reached, not written yet), oldest first.
 * shortcut: reads every planted order; keep the next check date on the order and index it past ~50k plantings.
 */
export async function dueChecks(now = new Date(), limit = 100) {
  const today = indiaDay(now);
  const orders = await Order.find(
    {...PAID_GREEN, 'fulfilment.plantedOn': {$exists: true}},
    {orderNo: 1, serviceName: 1, quantity: 1, fulfilment: 1, checks: 1},
  ).lean();
  return orders
    .map((o) => ({o, due: checksDue(o.fulfilment.plantedOn, o.checks).find((c) => c.on <= today)}))
    .filter((x) => x.due)
    .sort((a, b) => a.due.on.localeCompare(b.due.on))
    .slice(0, limit)
    .map(({o, due}) => ({
      _id: o._id,
      orderNo: o.orderNo,
      drive: driveName(o.serviceName),
      trees: o.quantity,
      site: o.fulfilment.site,
      months: due.months,
      on: due.on,
    }));
}

export async function tellChecksDue(now = new Date()) {
  const due = await dueChecks(now, 1000);
  if (due.length) checksDueToTeam(due.length);
  return due.length;
}
