// Placing, listing, reading and cancelling your own orders.
import {Router} from 'express';
import {z} from 'zod';
import {GREEN_DONATION, checkAnswers, packageOf, validateIntake} from '@pirento/shared';
import {liveService} from '../lib/catalog.js';
import {ApiError, badInput, callService, conflict, isId, requireAuth, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Expert, expertView} from '../models/Expert.js';
import {Order} from '../models/Order.js';
import {Shipment} from '../models/Shipment.js';
import {findAccessible, findOwn, nextOrderNo, questionsOf} from '../lib/orders.js';
import {discountOf} from '../lib/coupons.js';
import {lockClient} from '../lib/one.js';
import {customerAnswered} from '../lib/notices.js';
import {giftFields, mustHaveStock} from '../lib/giftox.js';

/** The buyer's own live gift order a tree donation is planted with. */
async function giftOf(req, service) {
  if (service.slug !== GREEN_DONATION.slug) throw badInput('Only a tree donation goes with a gift');
  const gift =
    isId(req.body.giftFor) && (await Order.findById(req.body.giftFor, {userId: 1, product: 1, status: 1, orderNo: 1}));
  if (!gift || gift.userId !== req.user.sub || gift.product !== 'giftox' || gift.status === 'cancelled') {
    throw badInput('Choose one of your gift orders');
  }
  return {id: String(gift._id), orderNo: gift.orderNo};
}

export const customerRoutes = Router();
customerRoutes.use(requireAuth);

customerRoutes.post(
  '/',
  validate(
    z.object({
      serviceSlug: z.string().max(80),
      packageId: z.string().max(40).optional(),
      quantity: z.number().int().min(1).default(1),
      ref: z.string().trim().toUpperCase().max(12).optional(),
      coupon: z.string().trim().toUpperCase().max(16).optional(),
      intake: z.record(z.string(), z.string()).default({}),
      giftFor: z.string().max(40).optional(), // a tree donation planted with one of the buyer's gift orders
    }),
  ),
  async (req, res) => {
    const service = await liveService(req.body.serviceSlug);
    if (!service?.price) throw new ApiError(400, 'NOT_FOR_SALE', 'This service cannot be bought online yet');

    // A paused product takes no new orders. If settings cannot be read, sales go on: a pause is never worth an outage.
    const settings = await callService(config.catalogUrl, '/internal/settings', {}).catch(() => null);
    if (settings?.paused.includes(service.product)) {
      throw new ApiError(503, 'PAUSED', 'Orders for this product are paused for now. Please try again later.');
    }

    const {answers, error} = validateIntake(service, req.body.intake);
    if (error) throw badInput(error);
    const maxQty = service.maxQty ?? 1;
    if (req.body.quantity > maxQty) throw badInput(`You can order at most ${maxQty} at a time`);

    // The client's member, if they have one; else the code they came with becomes it. An unknown code, or the
    // buyer's own, is ignored: it must never block a purchase.
    const lock = await lockClient({clientId: req.user.sub, code: req.body.ref, via: 'order'}).catch(() => null);
    const ref = lock?.code;

    const pack = packageOf(service, req.body.packageId);
    if (!pack) throw badInput('Choose one of the packages on offer');
    const full = pack.price * 100 * req.body.quantity; // the price is always the server's
    const coupon = req.body.coupon || undefined;
    const discount = coupon ? await discountOf(coupon, service.product, full, req.user.sub) : 0;
    if (service.product === 'giftox') {
      await mustHaveStock({serviceSlug: service.slug, serviceName: service.name, quantity: req.body.quantity});
    }
    const giftFor = req.body.giftFor ? await giftOf(req, service) : undefined;

    const order = await Order.create({
      ...giftFields(service.product, answers),
      giftFor,
      orderNo: await nextOrderNo(),
      userId: req.user.sub,
      email: req.user.email,
      product: service.product,
      serviceSlug: service.slug,
      serviceName: service.name,
      package: {id: pack.id, name: pack.name},
      quantity: req.body.quantity,
      amount: full - discount,
      coupon,
      discount,
      intake: answers,
      ...questionsOf(service),
      ref,
      timeline: [{status: 'pending_payment', note: 'Order placed'}],
    });
    res.status(201).json({data: order});
  },
);

customerRoutes.get('/', async (req, res) => {
  res.json({data: await Order.find({userId: req.user.sub}).sort({createdAt: -1}).limit(100)});
});

/** One order; a Legal order also names the expert working it (shown only to whoever may open the order). */
customerRoutes.get('/:id', async (req, res) => {
  const order = await findAccessible(req);
  const expert =
    order.product === 'legal' && order.assignee?.id
      ? expertView(await Expert.findOne({userId: order.assignee.id}).lean())
      : null;
  // A gift order shows the trees planted with it (paid donations), whose certificate the recipient can check.
  const gift = order.product === 'giftox';
  const [trees, parcels] = gift
    ? await Promise.all([
        Order.find(
          {'giftFor.id': String(order._id), status: {$in: ['paid', 'in_progress', 'completed']}},
          {orderNo: 1, quantity: 1, status: 1},
        ).lean(),
        // each parcel's state (one per recipient on a many-people order), never the address of anyone else
        Shipment.find({orderId: String(order._id)}, {recipientId: 1, awb: 1, status: 1, said: 1}).lean(),
      ])
    : [];
  res.json({data: {...order.toJSON(), expert, trees, parcels}});
});

/** The customer writes to the team on one of their orders. */
customerRoutes.post(
  '/:id/messages',
  validate(z.object({body: z.string().trim().min(2, 'Write a message').max(1000)})),
  async (req, res) => {
    const order = await findOwn(req);
    const updated = await Order.findByIdAndUpdate(
      order._id,
      {$push: {messages: {from: 'customer', body: req.body.body}}},
      {new: true},
    );
    customerAnswered(order, `A message: "${req.body.body.slice(0, 200)}"`);
    res.json({data: updated});
  },
);

/** After paying, the customer answers the service's after-payment questions; they may correct them until it is done. */
customerRoutes.put(
  '/:id/details',
  validate(z.object({answers: z.record(z.string(), z.string())})),
  async (req, res) => {
    const order = await findOwn(req);
    if (!order.afterQuestions?.length) throw badInput('This order asks no more questions');
    const {answers, error} = checkAnswers(order.afterQuestions, req.body.answers);
    if (error) throw badInput(error);
    const updated = await Order.findOneAndUpdate(
      {_id: order._id, status: {$in: ['paid', 'in_progress']}},
      {$set: {details: answers, detailsAt: new Date()}},
      {new: true},
    );
    if (!updated) throw conflict('NOT_LIVE', 'Details can be sent once the order is paid, until it is completed');
    customerAnswered(updated, 'Their answers');
    res.json({data: updated});
  },
);

/** Customers may cancel only before paying; after that it is the team's call. */
customerRoutes.post('/:id/cancel', async (req, res) => {
  const order = await findOwn(req);
  const cancelled = await Order.findOneAndUpdate(
    {_id: order._id, status: 'pending_payment'},
    {$set: {status: 'cancelled'}, $push: {timeline: {status: 'cancelled', note: 'Cancelled by you'}}},
    {new: true},
  );
  if (!cancelled) throw conflict('NOT_CANCELLABLE', 'Paid orders can only be cancelled by our team');
  res.json({data: cancelled});
});
