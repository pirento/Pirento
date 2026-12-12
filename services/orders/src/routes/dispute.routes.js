// Admin → Disputes (finance, ACCESS.payments): Razorpay disputes kept from the webhook (lib/disputes.js), the team's
// notes, and the order's own record as a one-page PDF to attach as evidence in Razorpay's dashboard.
import {Router} from 'express';
import {z} from 'zod';
import {ACCESS, audit, linesPdf, notFound, requireAuth, requireRole, validate} from '@pirento/shared/server';
import {Dispute} from '../models/Dispute.js';
import {Order} from '../models/Order.js';

export const disputeRoutes = Router();
disputeRoutes.use('/staff/disputes', requireAuth, requireRole(...ACCESS.payments));

const OPEN = ['open', 'under_review', 'action_required'];

/** Open ones by default, the nearest answer date first; ?status=won|lost|closed for the rest. */
disputeRoutes.get('/staff/disputes', async (req, res) => {
  const status = String(req.query.status ?? '');
  const filter = ['won', 'lost', 'closed'].includes(status) ? {status} : {status: {$in: OPEN}};
  if (req.query.count === '1') return res.json({data: {count: await Dispute.countDocuments(filter)}});
  res.json({data: await Dispute.find(filter).sort({respondBy: 1, createdAt: -1}).limit(200).lean()});
});

disputeRoutes.post(
  '/staff/disputes/:id/notes',
  validate(z.object({body: z.string().trim().min(1).max(2000)})),
  async (req, res) => {
    const d = await Dispute.findByIdAndUpdate(
      String(req.params.id),
      {$push: {notes: {by: req.user.email, body: req.body.body}}},
      {new: true},
    ).lean();
    if (!d) throw notFound('Dispute not found');
    audit(req, 'dispute.note', d._id);
    res.json({data: d});
  },
);

const day = (d) => (d ? new Date(d).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'}) : '—');

/** The order's record for the bank: what was bought, paid, done and said, from our own data only. */
disputeRoutes.get('/staff/disputes/:id/evidence.pdf', async (req, res) => {
  const d = await Dispute.findById(String(req.params.id)).lean();
  const order = d?.orderId && (await Order.findById(d.orderId).lean());
  if (!order) throw notFound('This dispute is not on an order');
  const f = order.fulfilment ?? {};
  const lines = [
    `Order #${order.orderNo}: record for dispute ${d._id}`,
    '',
    `Service: ${order.serviceName}${order.package?.name ? ` (${order.package.name})` : ''} x ${order.quantity}`,
    `Amount: Rs ${(order.amount / 100).toFixed(2)}`,
    `Buyer's email: ${order.email}`,
    `Payment: Razorpay ${order.payment?.razorpayPaymentId ?? d.paymentId}, paid ${day(order.paidAt)}`,
    `Invoice: ${order.invoiceNo ?? 'none'}`,
    `Status now: ${order.status}`,
    '',
    'Timeline',
    ...(order.timeline ?? []).map((t) => `${day(t.at)}  ${t.status}${t.note ? `: ${t.note}` : ''}`),
    ...(Object.keys(f).length
      ? [
          '',
          'Delivery record',
          ...Object.entries(f).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`),
        ]
      : []),
    ...((order.messages ?? []).length
      ? ['', 'Messages with the buyer', ...order.messages.map((m) => `${day(m.at)}  ${m.from}: ${m.body}`)]
      : []),
  ];
  audit(req, 'dispute.evidence', d._id, `order #${order.orderNo}`);
  res
    .type('application/pdf')
    .set('content-disposition', `attachment; filename="dispute-${d._id}.pdf"`)
    .send(linesPdf(lines));
});
