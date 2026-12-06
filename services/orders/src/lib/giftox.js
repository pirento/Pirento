// Giftox in the orders service: stock (checked when ordering, taken once on payment, given back when a paid order is
// cancelled before its parcel goes), orders to many people and their address links, branded boxes, boxes put
// together from items, when a parcel may be booked, and the saved-date reminders.
import crypto from 'node:crypto';
import {
  CUSTOM_BOX,
  GIFTOX,
  bulkDiscount,
  bulkPct,
  checkAnswers,
  checkoutQuestions,
  cleanRecipient,
  customBoxOf,
  deliverOnProblem,
  nextOccurrence,
  recipientProblem,
  remindOn,
  shipFromOf,
} from '@pirento/shared';
import {badInput, conflict, indiaDay, isId} from '@pirento/shared/server';
import {config} from '../config.js';
import {GiftItem} from '../models/GiftItem.js';
import {GiftReminder} from '../models/GiftReminder.js';
import {giftSettings} from '../models/GiftSettings.js';
import {GiftStock} from '../models/GiftStock.js';
import {Order} from '../models/Order.js';
import {Shipment} from '../models/Shipment.js';
import {addressAsked, giftDateSoon, stockLow} from './notices.js';

export const tokenHash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// ── Stock ──

/** What an order takes off the shelf: its box, or each item of a box put together. */
const linesOf = (order) =>
  order.items?.length
    ? order.items.map((i) => ({key: `item:${i.id}`, qty: i.qty * (order.quantity ?? 1), name: i.name}))
    : [{key: order.serviceSlug, qty: order.quantity ?? 1, name: order.serviceName}];

/** Why these lines cannot be sold now, or null. Boxes and items without a counted stock never sell out. */
export async function stockProblem(lines) {
  const rows = await GiftStock.find({_id: {$in: lines.map((l) => l.key)}}).lean();
  for (const l of lines) {
    const row = rows.find((r) => r._id === l.key);
    if (row && row.stock !== null && row.stock < l.qty) {
      return row.stock === 0 ? `${l.name} is sold out` : `Only ${row.stock} of ${l.name} left`;
    }
  }
  return null;
}

/** Refuses an order its stock cannot fill. */
export async function mustHaveStock(order) {
  const problem = await stockProblem(linesOf(order));
  if (problem) throw conflict('SOLD_OUT', problem);
}

/**
 * Takes a paid order's boxes or items off the stock, once (claimed on the order). Two payments for the last boxes
 * at the same moment can both pass the check at ordering: the second sets the stock to 0 and the team is told.
 */
export async function takeStock(order) {
  const claimed = await Order.updateOne({_id: order._id, stockTaken: {$ne: true}}, {$set: {stockTaken: true}});
  if (!claimed.modifiedCount) return;
  for (const l of linesOf(order)) {
    const row = await GiftStock.findOneAndUpdate(
      {_id: l.key, stock: {$gte: l.qty}},
      {$inc: {stock: -l.qty}},
      {new: true},
    ).lean();
    if (row) {
      if (row.stock <= row.lowAt) stockLow(l.key, l.name, row.stock);
      continue;
    }
    const short = await GiftStock.findOneAndUpdate({_id: l.key, stock: {$ne: null}}, {$set: {stock: 0}}).lean();
    if (short) stockLow(l.key, l.name, 0);
  }
}

/** A paid order cancelled before any of its parcels was booked: its boxes go back on the shelf, once. */
export async function returnStock(order) {
  if (await Shipment.exists({orderId: String(order._id), awb: {$exists: true}})) return;
  const claimed = await Order.updateOne({_id: order._id, stockTaken: true}, {$set: {stockTaken: false}});
  if (!claimed.modifiedCount) return;
  for (const l of linesOf(order)) {
    await GiftStock.updateOne({_id: l.key, stock: {$ne: null}}, {$inc: {stock: l.qty}});
  }
}

// ── What a Giftox order carries ──

/** When its parcel may go and whether it waits for a logo, from the answers at checkout. */
export const giftFields = (product, answers = {}) =>
  product === 'giftox'
    ? {
        ...(answers.deliverOn && {shipFrom: shipFromOf(answers.deliverOn)}),
        ...(answers.branding === 'Yes' && {branding: {step: 'logo', at: new Date()}}),
      }
    : {};

/** Whether a paid gift order may make its parcels now: any logo approved, and the date's booking day reached. */
// By step, not by the object: a hydrated order shows an unset nested `branding` as an empty object.
export const shipReady = (order, now = new Date()) =>
  (!order.branding?.step || order.branding.step === 'approved') && (!order.shipFrom || new Date(order.shipFrom) <= now);

/** The questions an order to many people asks once for all of them. */
export const bulkQuestions = (service) =>
  checkoutQuestions(service.product, service.slug, service.questions, {bulk: true});

/**
 * The fields of an order sending one box each to many people, priced at admin's bulk tier. A person without an
 * address is asked for it by link once the order is paid. Throws on a bad row, a bad answer or too little stock.
 */
export async function bulkOrderFields(service, pack, list, input) {
  if (service.product !== 'giftox') throw badInput('Only gift boxes go to many people');
  const recipients = (Array.isArray(list) ? list : []).map(cleanRecipient);
  if (recipients.length < 2) throw badInput('Add at least two people');
  if (recipients.length > GIFTOX.maxRecipients) throw badInput(`Up to ${GIFTOX.maxRecipients} people on one order`);
  for (const [i, r] of recipients.entries()) {
    const problem = recipientProblem(r);
    if (problem) throw badInput(`Row ${i + 1} (${r.name || 'no name'}): ${problem}`);
  }
  const questions = bulkQuestions(service);
  const {answers, error} = checkAnswers(questions, input);
  if (error) throw badInput(error);
  const late = answers.deliverOn && deliverOnProblem(answers.deliverOn);
  if (late) throw badInput(late);
  const problem = await stockProblem([{key: service.slug, qty: recipients.length, name: service.name}]);
  if (problem) throw conflict('SOLD_OUT', problem);
  const {bulkTiers} = await giftSettings();
  const full = pack.price * 100 * recipients.length;
  const pct = bulkPct(bulkTiers, recipients.length);
  const off = bulkDiscount(full, pct);
  return {
    quantity: recipients.length,
    amount: full - off,
    ...(off > 0 && {bulkDiscount: off, bulkPct: pct}),
    intake: answers,
    asked: questions.map(({id, label}) => ({id, label})),
    afterQuestions: service.afterQuestions ?? [],
    recipients: recipients.map((r) => ({
      ...r,
      email: r.email || undefined,
      ...(!r.address && {address: undefined, pincode: undefined, state: undefined}),
      status: r.address ? 'ready' : 'address',
    })),
    ...giftFields('giftox', answers),
  };
}

/** A box put together from admin's items: its lines and the price of one, in paise. Throws when it cannot be sold. */
export async function customBox(chosen, quantity) {
  const ids = (chosen ?? []).map((c) => c.id).filter(isId);
  const items = (await GiftItem.find({_id: {$in: ids}}).lean()).map((i) => ({...i, id: String(i._id)}));
  const {customFee} = await giftSettings();
  const box = customBoxOf(items, chosen, customFee);
  if (box.error) throw badInput(box.error);
  const problem = await stockProblem(
    box.lines.map((l) => ({key: `item:${l.id}`, qty: l.qty * quantity, name: l.name})),
  );
  if (problem) throw conflict('SOLD_OUT', problem);
  return {lines: box.lines, price: box.total, service: {...CUSTOM_BOX, product: 'giftox'}};
}

// ── Recipients' address links ──

/** Sends each recipient still without an address their own link, once (claimed on the recipient). */
export async function sendAddressLinks(order) {
  for (const r of order.recipients ?? []) {
    if (r.status !== 'address' || r.linkHash) continue;
    const token = crypto.randomBytes(24).toString('base64url');
    const set = await Order.updateOne(
      {_id: order._id, recipients: {$elemMatch: {_id: r._id, status: 'address', linkHash: {$exists: false}}}},
      {
        $set: {
          'recipients.$.linkHash': tokenHash(token),
          'recipients.$.linkUntil': new Date(Date.now() + GIFTOX.linkDays * 86_400_000),
          'recipients.$.linkSentAt': new Date(),
        },
      },
    );
    if (set.modifiedCount) await addressAsked(order, r, `${config.siteUrl}/gift/${token}`);
  }
}

/** A fresh link for one recipient (the buyer asked again): the old one stops working. */
export async function resendAddressLink(order, recipientId) {
  const r = order.recipients?.find((x) => String(x._id) === recipientId);
  if (!r || r.status !== 'address') throw badInput('This person has given their address already');
  if (r.linkSentAt && Date.now() - new Date(r.linkSentAt).getTime() < 86_400_000) {
    throw conflict('TOO_SOON', 'A link went to them in the last day');
  }
  await Order.updateOne(
    {_id: order._id, 'recipients._id': r._id},
    {$unset: {'recipients.$.linkHash': 1, 'recipients.$.linkUntil': 1}},
  );
  await sendAddressLinks(await Order.findById(order._id).lean());
}

/** The order and recipient a live address link belongs to, or null. */
export async function byAddressLink(token) {
  const hash = tokenHash(token);
  const order = await Order.findOne({'recipients.linkHash': hash}).lean();
  const r = order?.recipients.find((x) => x.linkHash === hash);
  if (!r || r.status !== 'address' || new Date(r.linkUntil) < new Date()) return null;
  if (!['paid', 'in_progress'].includes(order.status)) return null;
  return {order, r};
}

// ── Saved dates ──

/**
 * Reminds each saved date's owner once, remindBefore days ahead (claimed on `sentFor`).
 * shortcut: reads every saved date every few hours; keep the next date on the row and index it if there are very many.
 */
export async function remindGiftDates(now = new Date()) {
  const today = indiaDay(now);
  let sent = 0;
  for await (const rem of GiftReminder.find().cursor()) {
    const on = nextOccurrence(rem, now);
    if (!on || remindOn(on) > today || rem.sentFor === on) continue;
    const claimed = await GiftReminder.updateOne({_id: rem._id, sentFor: {$ne: on}}, {$set: {sentFor: on}});
    if (claimed.modifiedCount) {
      giftDateSoon(rem, on);
      sent++;
    }
  }
  return sent;
}
