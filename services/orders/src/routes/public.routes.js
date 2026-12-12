// Routes that need no sign-in.
import {Router} from 'express';
import {ApiError, notFound, razorpayConfig, webhookSignatureOk} from '@pirento/shared/server';
import {Order} from '../models/Order.js';
import {PartnerPlan} from '../models/PartnerPlan.js';
import {markPaid, noteExtraPayment} from '../lib/orders.js';
import {refundFailed} from '../lib/notices.js';
import {recordDispute} from '../lib/disputes.js';

export const publicRoutes = Router();

/** Tells the browser whether card/UPI payments are switched on. */
publicRoutes.get('/config', (_req, res) => res.json({data: {razorpayKeyId: razorpayConfig()?.keyId ?? null}}));

/** The Pirento One plans on offer, for its home page and dashboard. */
publicRoutes.get('/partner-plans', async (_req, res) => {
  const plans = await PartnerPlan.find({active: true}, {active: 0, createdAt: 0, updatedAt: 0, __v: 0}).sort({
    sort: 1,
    price: 1,
  });
  res.json({data: plans});
});

/** Public check of a completion code. Shows only what proves the work exists, never the customer. */
publicRoutes.get('/verify/:code', async (req, res) => {
  const order = await Order.findOne({code: req.params.code.toUpperCase(), status: 'completed'});
  if (!order) throw notFound('No completed work has this code');
  const done = order.timeline.findLast((t) => t.status === 'completed');
  res.json({data: {code: order.code, serviceName: order.serviceName, product: order.product, completedAt: done?.at}});
});

/** Razorpay tells us a payment was captured, a refund failed, or a payment is disputed. Signed over the raw body with the webhook secret. */
publicRoutes.post('/payments/razorpay/webhook', async (req, res) => {
  const cfg = razorpayConfig();
  if (!cfg || !webhookSignatureOk(cfg.webhookSecret, req.rawBody, req.headers['x-razorpay-signature'])) {
    throw new ApiError(400, 'BAD_SIGNATURE', 'Invalid signature');
  }
  const payment = req.body.payload?.payment?.entity;
  if (req.body.event === 'payment.captured' && payment?.order_id) {
    const order = await Order.findOne({'payment.razorpayOrderId': payment.order_id});
    if (order && payment.amount === order.amount) {
      const paid = await markPaid(
        order._id,
        {method: 'razorpay', razorpayOrderId: payment.order_id, razorpayPaymentId: payment.id},
        'Paid with Razorpay',
      );
      if (!paid) await noteExtraPayment(await Order.findById(order._id), payment.id);
    }
  }
  // A refund Razorpay could not complete: the order shows money owed again, and "Retry refund" sends a new one.
  const refund = req.body.payload?.refund?.entity;
  if (req.body.event === 'refund.failed' && refund?.id) {
    const order = await Order.findOneAndUpdate(
      {'payment.refundId': refund.id, 'payment.refunded': true},
      {
        $set: {'payment.refunded': false},
        $unset: {'payment.refundId': 1},
        $inc: {'payment.refundTries': 1},
        $push: {timeline: {status: 'cancelled', note: 'The refund did not go through. Our team will send it again.'}},
      },
    );
    if (order) refundFailed(order, `Razorpay could not complete refund ${refund.id}`);
  }
  // A chargeback or other dispute on a payment: kept for admin → Disputes, finance told.
  if (String(req.body.event).startsWith('payment.dispute.'))
    await recordDispute(req.body.event, req.body.payload?.dispute?.entity);
  res.json({data: {ok: true}});
});
