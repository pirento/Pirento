// Finding orders the caller may see or act on, and moving them to paid.
import crypto from 'node:crypto';
import {dueDays, serviceQuestions} from '@pirento/shared';
import {
  SEES_ALL_WORK,
  canUse,
  isId,
  nextSeq,
  notFound,
  productScope,
  razorpayConfig,
  refundPayment,
} from '@pirento/shared/server';
import {CODE_PREFIX} from '../config.js';
import {Order} from '../models/Order.js';
import {Partner} from '../models/Partner.js';
import {liveService} from './catalog.js';
import {takeUse} from './coupons.js';
import {issueInvoice} from './invoices.js';
import {autoShip} from './shipments.js';
import {sendAddressLinks, takeStock} from './giftox.js';
import {sendGreenGift} from './greenPlus.js';
import {newOrder, orderPaid, referralCame} from './notices.js';

/** Six-digit order numbers, starting at 100001. */
export const nextOrderNo = async () => (await nextSeq('order')) + 100000;

/**
 * The questions an order keeps, since an admin may change a service's questions later: the labels of what checkout
 * asked, and the questions the customer answers after paying.
 */
export const questionsOf = (service) => ({
  asked: serviceQuestions(service).map(({id, label}) => ({id, label})),
  afterQuestions: service.afterQuestions ?? [],
});

/** Finance, superadmins and team leads see every order; operations staff see theirs and the unassigned ones. */
export const seesAllWork = (req) => SEES_ALL_WORK.includes(req.user?.role);

const inScope = (req, order) => productScope(req)?.includes(order.product) ?? true;

/** Support reads orders to answer tickets; operations staff only open work that is theirs or nobody's yet. */
const staffCanSee = (req, order) => {
  if (!inScope(req, order)) return false;
  if (req.user?.role === 'support') return true;
  if (!canUse(req, 'orders')) return false;
  if (req.user.role === 'expert') return order.assignee?.id === req.user.sub; // experts open only what is handed to them
  return seesAllWork(req) || !order.assignee?.id || order.assignee.id === req.user.sub;
};

/** The order in the URL, if the caller owns it or may see it as staff. Anyone else gets a 404, not a 403. */
export async function findAccessible(req) {
  const order = isId(req.params.id) && (await Order.findById(req.params.id));
  if (!order || (order.userId !== req.user.sub && !staffCanSee(req, order))) throw notFound('Order not found');
  return order;
}

/** The order in the URL, only if it is the caller's own: paying and cancelling are the customer's acts. */
export async function findOwn(req) {
  const order = isId(req.params.id) && (await Order.findById(req.params.id));
  if (!order || order.userId !== req.user.sub) throw notFound('Order not found');
  return order;
}

/**
 * Moves an order from pending_payment to paid, exactly once, and counts its discount code.
 * Returns null when the order was not pending any more (already paid, or cancelled).
 */
/** The due date from the service's delivery time as it sells now; a service with none gets none. */
async function setDue(order) {
  const days = dueDays((await liveService(order.serviceSlug)).deliveryTime);
  if (!days) return;
  const dueAt = new Date(order.paidAt.getTime() + days * 86_400_000);
  await Order.updateOne({_id: order._id, dueAt: {$exists: false}}, {$set: {dueAt}});
  order.dueAt = dueAt;
}

export async function markPaid(id, payment, note) {
  const paid = await Order.findOneAndUpdate(
    {_id: id, status: 'pending_payment'},
    {$set: {status: 'paid', payment, paidAt: new Date()}, $push: {timeline: {status: 'paid', note}}},
    {new: true},
  );
  // Counted once per order (a wallet payment took it before debiting; then this is a no-op).
  if (paid) {
    await takeUse(paid, {strict: false});
    if (paid.product === 'giftox') {
      await takeStock(paid).catch((err) => console.error('gift stock', paid.orderNo, err.message));
      sendAddressLinks(paid).catch((err) => console.error('gift links', paid.orderNo, err.message));
    }
    setDue(paid).catch((err) => console.error('due date', paid.orderNo, err.message));
    // Trees planted for someone: their page, and an SMS when the buyer gave their mobile.
    sendGreenGift(paid).catch((err) => console.error('green gift', paid.orderNo, err.message));
    // The invoice first, so a parcel booked right after can carry its number; both in the background.
    issueInvoice(paid)
      .then((invoice) => orderPaid(paid, invoice))
      .catch((err) => console.error('invoice', paid.orderNo, err.message))
      // A gift box ships by itself once Pirento AI has checked the address.
      .finally(() => autoShip(paid).catch((err) => console.error('autoship', paid.orderNo, err.message)));
  }
  if (paid) {
    if (!paid.assignee?.id) newOrder(paid);
    if (paid.ref) {
      Partner.findOne({code: paid.ref}, {userId: 1})
        .then((partner) => partner && referralCame(partner, paid))
        .catch((err) => console.error('referral notice', paid.orderNo, err.message));
    }
  }
  return paid;
}

/** A fresh public completion code for a product, or undefined if it has none. */
export const completionCode = (product) =>
  CODE_PREFIX[product] && `${CODE_PREFIX[product]}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

/** Refunds a cancelled card/UPI order's payment to the card or UPI it came from; returns the Razorpay refund id. */
export async function refundCard(order) {
  const cfg = razorpayConfig();
  if (!cfg)
    throw Object.assign(new Error('Razorpay is switched off, so this refund cannot be sent'), {
      status: 503,
      code: 'PAYMENTS_UNAVAILABLE',
    });
  const {razorpayPaymentId: id, refundTries = 0} = order.payment;
  return (await refundPayment(cfg, id, `refund-${id}-${refundTries}`)).id ?? undefined;
}

/**
 * A card/UPI payment captured for an order that was already paid another way, or cancelled.
 * Noted once on the order, where the customer and the team both see it, then refunded in full.
 */
export async function noteExtraPayment(order, paymentId) {
  if (order.payment?.razorpayPaymentId === paymentId) return;
  const noted = await Order.updateOne(
    {_id: order._id, 'payment.extra': {$ne: paymentId}},
    {
      $push: {
        'payment.extra': paymentId,
        timeline: {
          status: order.status,
          note: 'A card/UPI payment arrived after this order was settled. It is being refunded.',
        },
      },
    },
  );
  if (noted.modifiedCount) console.warn(`Extra Razorpay payment ${paymentId} on order ${order.orderNo}`);
  if (order.payment?.extraRefunded?.includes(paymentId)) return;
  // A failure here is retried when Razorpay reports the payment again, or by staff from the order (refundExtra).
  await refundExtra(order, paymentId, `refund-${paymentId}-extra`).catch((err) =>
    console.warn(`Refund of extra payment ${paymentId} on order ${order.orderNo} failed: ${err.message}`),
  );
}

/** Refunds one extra payment in full and notes it on the order once. Throws when Razorpay refuses. */
export async function refundExtra(order, paymentId, idempotencyKey) {
  await refundPayment(razorpayConfig(), paymentId, idempotencyKey);
  await Order.updateOne(
    {_id: order._id, 'payment.extraRefunded': {$ne: paymentId}},
    {
      $push: {
        'payment.extraRefunded': paymentId,
        timeline: {status: order.status, note: 'That extra payment was refunded to your card or UPI.'},
      },
    },
  );
}
