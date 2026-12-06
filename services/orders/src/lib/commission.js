// Pirento One commission on an order: fixed on the order when it completes, then credited to the member's wallet once.
import {shareOf} from '@pirento/shared';
import {Order} from '../models/Order.js';
import {Partner} from '../models/Partner.js';
import {creditShare, shareFor} from './one.js';
import {commissionPaid} from './notices.js';

/** Paise for `pct` percent of `amount` paise, rounded down. */
export const commissionOf = shareOf;

/** The commission this order earns at the member's rate for its product today, or null (never on their own order). */
export async function commissionFor(order, now = new Date()) {
  if (!order.ref || !order.amount) return null;
  const partner = await Partner.findOne({code: order.ref}).lean();
  if (!partner || partner.userId === order.userId) return null;
  const share = await shareFor(partner, order.product, order.amount, now);
  return share ? {userId: partner.userId, key: order.product, ...share, at: now} : null;
}

/** Credits an unpaid commission. Safe to call again: the wallet applies ref `commission-<order id>` once. */
export async function payCommission(order) {
  const c = order.commission;
  if (!c?.amount || c.paid) return false;
  await creditShare(c.userId, c, `commission-${order._id}`, `Pirento One commission, order #${order.orderNo}`);
  await Order.updateOne({_id: order._id}, {$set: {'commission.paid': true}});
  commissionPaid(order, c);
  return true;
}
