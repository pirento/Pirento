// Giftox's own routes: what is in stock and the items for a box of your own (public), sending one box to many
// people, a box you put together, recipients' address links, branded-box approval, reporting a problem, saved gift
// dates, the year's statement and asking for a quote; and the team's stock, items, vendors, prices and mockups.
import {Router} from 'express';
import {z} from 'zod';
import {
  CUSTOM_BOX,
  GIFTOX,
  GIFT_BOXES,
  OCCASIONS,
  addressProblem,
  checkoutQuestions,
  cleanRecipient,
  dateOk,
  packageOf,
  tiersProblem,
  validateIntake,
} from '@pirento/shared';
import {
  ACCESS,
  ApiError,
  audit,
  badInput,
  callService,
  conflict,
  isId,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {PAID_STATUSES, config} from '../config.js';
import {liveService} from '../lib/catalog.js';
import {bulkOrderFields, byAddressLink, customBox, giftFields, resendAddressLink} from '../lib/giftox.js';
import {lockClient} from '../lib/one.js';
import {findAccessible, findOwn, nextOrderNo} from '../lib/orders.js';
import {brandingNeedsTeam, brandingTaken, mockupReady, orderUpdate} from '../lib/notices.js';
import {autoShip} from '../lib/shipments.js';
import {GiftItem} from '../models/GiftItem.js';
import {GiftReminder} from '../models/GiftReminder.js';
import {GiftSettings, giftSettings} from '../models/GiftSettings.js';
import {GiftStock} from '../models/GiftStock.js';
import {GiftVendor} from '../models/GiftVendor.js';
import {Order} from '../models/Order.js';
import {OrderFile} from '../models/OrderFile.js';

export const giftoxRoutes = Router();

const team = [requireAuth, requireRole(...ACCESS.giftox)];
const pricing = [requireAuth, requireRole(...ACCESS.pricing)];
const intake = z.record(z.string(), z.string()).default({});
const ref = z.string().trim().toUpperCase().max(12).optional();

/** A paused product takes no new orders; when settings cannot be read, sales go on. */
async function mustBeOpen() {
  const settings = await callService(config.catalogUrl, '/internal/settings', {}).catch(() => null);
  if (settings?.paused.includes('giftox')) {
    throw new ApiError(503, 'PAUSED', 'Orders for this product are paused for now. Please try again later.');
  }
}

const left = (row) => (row && row.stock !== null ? row.stock : null);

// ── Public ──

/** What is in stock (null: not counted), the items for a box of your own, and the bulk prices. */
giftoxRoutes.get('/giftox/shop', async (_req, res) => {
  const [stock, items, settings] = await Promise.all([
    GiftStock.find().lean(),
    GiftItem.find({active: true}).lean(),
    giftSettings(),
  ]);
  const of = (key) => left(stock.find((s) => s._id === key));
  res.json({
    data: {
      stock: Object.fromEntries(GIFT_BOXES.map((b) => [`giftox-${b.boxId}`, of(`giftox-${b.boxId}`)])),
      items: items
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((i) => ({id: String(i._id), name: i.name, about: i.about, price: i.price, left: of(`item:${i._id}`)})),
      bulkTiers: settings.bulkTiers,
      customFee: settings.customFee,
    },
  });
});

/** A recipient's own link: who it is from and what is coming, never the price. */
giftoxRoutes.get('/gift/:token', async (req, res) => {
  const found = await byAddressLink(req.params.token);
  if (!found) throw notFound('This link has expired or was used. Ask the sender for a new one.');
  const {order, r} = found;
  res.json({
    data: {
      name: r.name.split(' ')[0],
      from: order.intake?.fromName || 'Someone',
      box: order.serviceName,
      message: order.intake?.message ?? '',
      deliverOn: order.intake?.deliverOn ?? null,
    },
  });
});

/** The recipient gives their address; the parcel is made as soon as the order may ship. */
giftoxRoutes.post(
  '/gift/:token',
  validate(z.object({address: z.string().max(300), pincode: z.string().max(6), state: z.string().max(60)})),
  async (req, res) => {
    const found = await byAddressLink(req.params.token);
    if (!found) throw notFound('This link has expired or was used. Ask the sender for a new one.');
    const {order, r} = found;
    const a = cleanRecipient({...r, ...req.body});
    const problem = addressProblem(a);
    if (problem) throw badInput(problem);
    const set = await Order.findOneAndUpdate(
      {_id: order._id, recipients: {$elemMatch: {_id: r._id, status: 'address', linkHash: r.linkHash}}},
      {
        $set: {
          'recipients.$.address': a.address,
          'recipients.$.pincode': a.pincode,
          'recipients.$.state': a.state,
          'recipients.$.status': 'ready',
          'recipients.$.filledAt': new Date(),
        },
        $unset: {'recipients.$.linkHash': 1},
      },
      {new: true},
    );
    if (!set) throw conflict('USED', 'This address was given already');
    autoShip(set).catch((err) => console.error('gift ship', set.orderNo, err.message));
    res.json({data: {saved: true}});
  },
);

// ── The customer ──

giftoxRoutes.use(
  ['/giftox/bulk', '/giftox/custom', '/giftox/reminders', '/giftox/statement', '/giftox/quote'],
  requireAuth,
);

/** One box each to many people: a list with addresses, or names and mobiles who fill in their own. */
giftoxRoutes.post(
  '/giftox/bulk',
  validate(
    z.object({
      serviceSlug: z.string().max(80),
      packageId: z.string().max(40).optional(),
      recipients: z.array(z.record(z.string(), z.string())).max(GIFTOX.maxRecipients),
      intake,
      ref,
    }),
  ),
  async (req, res) => {
    const service = await liveService(req.body.serviceSlug);
    if (!service?.price || service.product !== 'giftox') throw badInput('Choose a gift box');
    await mustBeOpen();
    const pack = packageOf(service, req.body.packageId);
    if (!pack) throw badInput('Choose one of the packages on offer');
    const fields = await bulkOrderFields(service, pack, req.body.recipients, req.body.intake);
    const lock = await lockClient({clientId: req.user.sub, code: req.body.ref, via: 'order'}).catch(() => null);
    const order = await Order.create({
      orderNo: await nextOrderNo(),
      userId: req.user.sub,
      email: req.user.email,
      product: 'giftox',
      serviceSlug: service.slug,
      serviceName: service.name,
      package: {id: pack.id, name: pack.name},
      ...fields,
      ref: lock?.code,
      timeline: [{status: 'pending_payment', note: `Order placed for ${fields.quantity} people`}],
    });
    res.status(201).json({data: order});
  },
);

/** A box put together from the team's items: priced on the server from the items and the packing fee. */
giftoxRoutes.post(
  '/giftox/custom',
  validate(
    z.object({
      items: z.array(z.object({id: z.string().max(40), qty: z.number().int()})).max(GIFTOX.customMax + 1),
      quantity: z.number().int().min(1).max(10).default(1),
      intake,
      ref,
    }),
  ),
  async (req, res) => {
    await mustBeOpen();
    const {lines, price, service} = await customBox(req.body.items, req.body.quantity);
    const {answers, error} = validateIntake(service, req.body.intake);
    if (error) throw badInput(error);
    const lock = await lockClient({clientId: req.user.sub, code: req.body.ref, via: 'order'}).catch(() => null);
    const order = await Order.create({
      ...giftFields('giftox', answers),
      orderNo: await nextOrderNo(),
      userId: req.user.sub,
      email: req.user.email,
      product: 'giftox',
      serviceSlug: CUSTOM_BOX.slug,
      serviceName: CUSTOM_BOX.name,
      quantity: req.body.quantity,
      items: lines,
      amount: price * req.body.quantity,
      intake: answers,
      asked: checkoutQuestions('giftox', CUSTOM_BOX.slug).map(({id, label}) => ({id, label})),
      ref: lock?.code,
      timeline: [{status: 'pending_payment', note: 'Order placed'}],
    });
    res.status(201).json({data: order});
  },
);

/** The buyer fills in a recipient's address themselves (they found it, or the link ran out). */
giftoxRoutes.put(
  '/:id/recipients/:rid',
  requireAuth,
  validate(z.object({address: z.string().max(300), pincode: z.string().max(6), state: z.string().max(60)})),
  async (req, res) => {
    const order = await findOwn(req);
    const r = order.recipients?.find((x) => String(x._id) === req.params.rid);
    if (!r) throw notFound('Person not found');
    const a = cleanRecipient({...r.toObject(), ...req.body});
    const problem = addressProblem(a);
    if (problem) throw badInput(problem);
    const set = await Order.findOneAndUpdate(
      {_id: order._id, recipients: {$elemMatch: {_id: r._id, status: 'address'}}},
      {
        $set: {
          'recipients.$.address': a.address,
          'recipients.$.pincode': a.pincode,
          'recipients.$.state': a.state,
          'recipients.$.status': 'ready',
          'recipients.$.filledAt': new Date(),
        },
        $unset: {'recipients.$.linkHash': 1},
      },
      {new: true},
    );
    if (!set) throw conflict('NOT_WAITING', 'This person’s address is in already');
    if (PAID_STATUSES.includes(set.status))
      autoShip(set).catch((err) => console.error('gift ship', set.orderNo, err.message));
    res.json({data: set});
  },
);

giftoxRoutes.post('/:id/recipients/:rid/resend', requireAuth, async (req, res) => {
  const order = await findOwn(req);
  if (!['paid', 'in_progress'].includes(order.status)) throw badInput('Links go once the order is paid');
  await resendAddressLink(order, req.params.rid);
  res.json({data: await Order.findById(order._id)});
});

/** The customer approves the mockup of their branded box: packing and the parcel follow. */
giftoxRoutes.post('/:id/branding/approve', requireAuth, async (req, res) => {
  const order = await findOwn(req);
  const set = await Order.findOneAndUpdate(
    {_id: order._id, 'branding.step': 'review'},
    {
      $set: {branding: {step: 'approved', at: new Date()}},
      $push: {timeline: {status: order.status, note: 'You approved the mockup'}},
    },
    {new: true},
  );
  if (!set) throw conflict('NOT_IN_REVIEW', 'There is no mockup waiting for you');
  autoShip(set).catch((err) => console.error('gift ship', set.orderNo, err.message));
  res.json({data: set});
});

giftoxRoutes.post(
  '/:id/branding/changes',
  requireAuth,
  validate(z.object({note: z.string().trim().min(3, 'Say what to change').max(500)})),
  async (req, res) => {
    const order = await findOwn(req);
    const set = await Order.findOneAndUpdate(
      {_id: order._id, 'branding.step': 'review'},
      {
        $set: {branding: {step: 'mockup', note: req.body.note, at: new Date()}},
        $push: {messages: {from: 'customer', body: `Mockup changes: ${req.body.note}`}},
      },
      {new: true},
    );
    if (!set) throw conflict('NOT_IN_REVIEW', 'There is no mockup waiting for you');
    brandingNeedsTeam(set, 'Changes asked', req.body.note.slice(0, 300));
    res.json({data: set});
  },
);

const PROBLEMS = ['Damaged', 'Something missing', 'Wrong item', 'Not delivered', 'Other'];

/** Something wrong with a gift: one support ticket per order, with the order and any photos the customer added. */
giftoxRoutes.post(
  '/:id/problem',
  requireAuth,
  validate(z.object({what: z.enum(PROBLEMS), note: z.string().trim().min(5, 'Tell us what happened').max(1000)})),
  async (req, res) => {
    const order = await findOwn(req);
    if (order.product !== 'giftox' || !PAID_STATUSES.includes(order.status))
      throw badInput('Report a problem on a paid gift');
    if (order.problem) throw conflict('REPORTED', `Already reported as ticket #${order.problem.ticketNo}`);
    const photos = await OrderFile.countDocuments({orderId: String(order._id), from: 'customer'});
    const ticket = await callService(config.supportUrl, '/internal/tickets', {
      userId: order.userId,
      email: order.email,
      subject: `${req.body.what}: order #${order.orderNo}`,
      message: `${req.body.note}\n\n${order.serviceName}${order.quantity > 1 ? ` × ${order.quantity}` : ''}. ${photos ? `${photos} file(s) on the order.` : 'No photos on the order.'}`,
      product: 'giftox',
      orderNo: order.orderNo,
      priority: 'high',
      via: 'giftox',
    });
    const set = await Order.findOneAndUpdate(
      {_id: order._id, problem: {$exists: false}},
      {$set: {problem: {ticketNo: ticket.ticketNo, at: new Date()}}},
      {new: true},
    );
    res.status(201).json({data: {order: set, ticket}});
  },
);

/** A company's large order: a quote from the team, as a support ticket. */
giftoxRoutes.post(
  '/giftox/quote',
  validate(
    z.object({
      count: z.number().int().min(1).max(100_000),
      box: z.string().trim().max(120).default(''),
      company: z.string().trim().max(120).default(''),
      note: z.string().trim().max(1000).default(''),
    }),
  ),
  async (req, res) => {
    const {count, box, company, note} = req.body;
    const ticket = await callService(config.supportUrl, '/internal/tickets', {
      userId: req.user.sub,
      email: req.user.email,
      subject: `Quote for ${count} gift boxes${company ? `, ${company}` : ''}`.slice(0, 120),
      message: `Boxes: ${count}${box ? ` of ${box}` : ''}.${company ? ` Company: ${company}.` : ''}${note ? `\n\n${note}` : ''}`,
      product: 'giftox',
      priority: 'high',
      via: 'giftox',
    });
    res.status(201).json({data: ticket});
  },
);

// Saved dates: a reminder before each.
giftoxRoutes.get('/giftox/reminders', async (req, res) => {
  res.json({data: await GiftReminder.find({userId: req.user.sub}).sort({date: 1}).lean()});
});

giftoxRoutes.post(
  '/giftox/reminders',
  validate(
    z.object({
      title: z.string().trim().min(2).max(80),
      kind: z.enum(OCCASIONS),
      date: z.string().refine(dateOk, 'Choose a date'),
      yearly: z.boolean().default(true),
    }),
  ),
  async (req, res) => {
    // shortcut: count then create may let a double click save one past the limit; harmless.
    if ((await GiftReminder.countDocuments({userId: req.user.sub})) >= GIFTOX.reminders) {
      throw conflict('TOO_MANY', `Up to ${GIFTOX.reminders} dates`);
    }
    res.status(201).json({data: await GiftReminder.create({...req.body, userId: req.user.sub})});
  },
);

giftoxRoutes.delete('/giftox/reminders/:rid', async (req, res) => {
  const gone = isId(req.params.rid) && (await GiftReminder.deleteOne({_id: req.params.rid, userId: req.user.sub}));
  if (!gone?.deletedCount) throw notFound('Date not found');
  res.json({data: {deleted: true}});
});

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** A financial year's gift orders as CSV, for a company's accounts (April to March, India time). */
giftoxRoutes.get('/giftox/statement', async (req, res) => {
  const fy = Number(req.query.fy);
  if (!Number.isInteger(fy) || fy < 2020 || fy > 2100) throw badInput('Choose a financial year');
  const from = new Date(`${fy}-04-01T00:00:00+05:30`);
  const to = new Date(`${fy + 1}-04-01T00:00:00+05:30`);
  const orders = await Order.find(
    {userId: req.user.sub, product: 'giftox', status: {$in: PAID_STATUSES}, paidAt: {$gte: from, $lt: to}},
    {
      orderNo: 1,
      paidAt: 1,
      serviceName: 1,
      quantity: 1,
      recipients: 1,
      amount: 1,
      bulkDiscount: 1,
      discount: 1,
      invoiceNo: 1,
      status: 1,
    },
  )
    .sort({paidAt: 1})
    .lean();
  const rows = [
    ['Order', 'Paid on', 'Box', 'Boxes', 'People', 'Discount (₹)', 'Paid (₹)', 'Invoice', 'Status'],
    ...orders.map((o) => [
      o.orderNo,
      new Date(o.paidAt.getTime() + 330 * 60_000).toISOString().slice(0, 10),
      o.serviceName,
      o.quantity ?? 1,
      o.recipients?.length ?? 1,
      ((o.bulkDiscount ?? 0) + (o.discount ?? 0)) / 100,
      o.amount / 100,
      o.invoiceNo ?? '',
      o.status,
    ]),
  ];
  res.set({
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="giftox-${fy}-${String(fy + 1).slice(2)}.csv"`,
  });
  res.send(rows.map((r) => r.map(csvCell).join(',')).join('\n'));
});

// ── The team ──

/**
 * Admin → Giftox: every box and item with its stock and vendor, the reorder list (at or under its warning level,
 * with the last 30 days' sales), branded boxes waiting on the team, orders waiting for recipients' addresses, and
 * recent ratings.
 */
giftoxRoutes.get('/staff/giftox', ...team, async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [stock, items, vendors, settings, branding, waiting, rated, sold] = await Promise.all([
    GiftStock.find().lean(),
    GiftItem.find().sort({name: 1}).lean(),
    GiftVendor.find().sort({name: 1}).lean(),
    giftSettings(),
    Order.find(
      {product: 'giftox', 'branding.step': {$in: ['mockup', 'review', 'logo']}, status: {$in: ['paid', 'in_progress']}},
      {orderNo: 1, serviceName: 1, branding: 1, quantity: 1, email: 1},
    )
      .sort({'branding.at': 1})
      .limit(100)
      .lean(),
    Order.aggregate([
      {$match: {product: 'giftox', status: {$in: ['paid', 'in_progress']}, 'recipients.status': 'address'}},
      {
        $project: {
          orderNo: 1,
          serviceName: 1,
          people: {$size: '$recipients'},
          waiting: {$size: {$filter: {input: '$recipients', cond: {$eq: ['$$this.status', 'address']}}}},
        },
      },
      {$limit: 100},
    ]),
    Order.find({product: 'giftox', rating: {$exists: true}}, {orderNo: 1, serviceName: 1, rating: 1})
      .sort({'rating.at': -1})
      .limit(20)
      .lean(),
    Order.aggregate([
      {$match: {product: 'giftox', status: {$in: PAID_STATUSES}, paidAt: {$gte: since}}},
      {
        $facet: {
          boxes: [{$group: {_id: '$serviceSlug', n: {$sum: '$quantity'}}}],
          items: [
            {$unwind: '$items'},
            {$group: {_id: {$concat: ['item:', '$items.id']}, n: {$sum: {$multiply: ['$items.qty', '$quantity']}}}},
          ],
        },
      },
    ]),
  ]);
  const soldOf = Object.fromEntries([...sold[0].boxes, ...sold[0].items].map((r) => [r._id, r.n]));
  const row = (key, name, extra = {}) => {
    const s = stock.find((x) => x._id === key);
    return {
      key,
      name,
      stock: left(s),
      lowAt: s?.lowAt ?? 5,
      vendorId: s?.vendorId ?? null,
      sold30: soldOf[key] ?? 0,
      ...extra,
    };
  };
  const boxes = GIFT_BOXES.map((b) => row(`giftox-${b.boxId}`, b.name));
  const itemRows = items.map((i) =>
    row(`item:${i._id}`, i.name, {id: String(i._id), price: i.price, about: i.about, active: i.active}),
  );
  const reorder = [...boxes, ...itemRows].filter((r) => r.stock !== null && r.stock <= r.lowAt);
  const ratings = rated.map((o) => ({orderNo: o.orderNo, serviceName: o.serviceName, ...o.rating}));
  res.json({data: {boxes, items: itemRows, vendors, settings, reorder, branding, waiting, ratings}});
});

/** Sets a box's or item's stock (null: not counted), its warning level and vendor. */
giftoxRoutes.put(
  '/staff/giftox/stock/:key',
  ...team,
  validate(
    z.object({
      stock: z.number().int().min(0).max(1_000_000).nullable(),
      lowAt: z.number().int().min(0).max(100_000),
      vendorId: z.string().max(40).nullable().default(null),
    }),
  ),
  async (req, res) => {
    const key = req.params.key;
    const known =
      GIFT_BOXES.some((b) => `giftox-${b.boxId}` === key) ||
      (key.startsWith('item:') && (await GiftItem.exists({_id: isId(key.slice(5)) ? key.slice(5) : null})));
    if (!known) throw notFound('No such box or item');
    if (req.body.vendorId && !(isId(req.body.vendorId) && (await GiftVendor.exists({_id: req.body.vendorId}))))
      throw badInput('Choose a vendor');
    const row = await GiftStock.findOneAndUpdate({_id: key}, {$set: req.body}, {upsert: true, new: true}).lean();
    audit(req, 'giftox.stock', key, req.body.stock === null ? 'not counted' : String(req.body.stock));
    res.json({data: row});
  },
);

const itemBody = z.object({
  name: z.string().trim().min(2).max(80),
  about: z.string().trim().max(200).default(''),
  price: z.number().int().min(100).max(10_000_000), // paise
  active: z.boolean().default(true),
});

giftoxRoutes.post('/staff/giftox/items', ...pricing, validate(itemBody), async (req, res) => {
  const item = await GiftItem.create(req.body);
  audit(req, 'giftox.item', String(item._id), `${item.name} ₹${item.price / 100}`);
  res.status(201).json({data: item});
});

giftoxRoutes.put('/staff/giftox/items/:itemId', ...pricing, validate(itemBody), async (req, res) => {
  const item =
    isId(req.params.itemId) && (await GiftItem.findByIdAndUpdate(req.params.itemId, {$set: req.body}, {new: true}));
  if (!item) throw notFound('Item not found');
  audit(req, 'giftox.item', String(item._id), `${item.name} ₹${item.price / 100}${item.active ? '' : ' (off)'}`);
  res.json({data: item});
});

const vendorBody = z.object({
  name: z.string().trim().min(2).max(120),
  contact: z.string().trim().max(80).default(''),
  phone: z.string().trim().max(20).default(''),
  email: z.union([z.email(), z.literal('')]).default(''),
  notes: z.string().trim().max(500).default(''),
  leadDays: z.number().int().min(0).max(90).nullable().default(null),
});

giftoxRoutes.post('/staff/giftox/vendors', ...team, validate(vendorBody), async (req, res) => {
  const vendor = await GiftVendor.create(req.body);
  audit(req, 'giftox.vendor', String(vendor._id), vendor.name);
  res.status(201).json({data: vendor});
});

giftoxRoutes.put('/staff/giftox/vendors/:vendorId', ...team, validate(vendorBody), async (req, res) => {
  const vendor =
    isId(req.params.vendorId) &&
    (await GiftVendor.findByIdAndUpdate(req.params.vendorId, {$set: req.body}, {new: true}));
  if (!vendor) throw notFound('Vendor not found');
  audit(req, 'giftox.vendor', String(vendor._id), vendor.name);
  res.json({data: vendor});
});

/** Bulk discounts by number of boxes and the packing fee of a box of your own: finance and superadmins. */
giftoxRoutes.put(
  '/staff/giftox/settings',
  ...pricing,
  validate(
    z.object({
      bulkTiers: z.array(z.object({min: z.number().int(), pct: z.number()})).max(5),
      customFee: z.number().int().min(0).max(1_000_000),
    }),
  ),
  async (req, res) => {
    const tiers = [...req.body.bulkTiers].sort((a, b) => a.min - b.min);
    const problem = tiersProblem(tiers);
    if (problem) throw badInput(problem);
    const row = await GiftSettings.findOneAndUpdate(
      {_id: 'main'},
      {$set: {bulkTiers: tiers, customFee: req.body.customFee}},
      {upsert: true, new: true},
    ).lean();
    audit(
      req,
      'giftox.settings',
      'main',
      `${tiers.map((t) => `${t.min}+: ${t.pct}%`).join(', ') || 'no tiers'}; fee ₹${req.body.customFee / 100}`,
    );
    res.json({data: row});
  },
);

/** The team sends its mockup (a file it added to the order) for the customer to approve. */
giftoxRoutes.patch('/staff/:id/branding', ...team, async (req, res) => {
  const order = await findAccessible(req);
  if (!(await OrderFile.exists({orderId: String(order._id), from: 'team'}))) {
    throw badInput('Add the mockup to the order’s documents first');
  }
  const set = await Order.findOneAndUpdate(
    {_id: order._id, 'branding.step': 'mockup'},
    {
      $set: {branding: {step: 'review', at: new Date()}},
      $push: {timeline: {status: order.status, note: 'Mockup sent for your approval'}},
    },
    {new: true},
  );
  if (!set) throw conflict('NOT_MOCKUP', 'This order is not waiting for a mockup');
  audit(req, 'giftox.mockup', `#${order.orderNo}`);
  brandingTaken(set);
  mockupReady(set);
  res.json({data: set});
});

/** The team ends a recipient who cannot be reached (no address came): their box is not sent. */
giftoxRoutes.post('/staff/:id/recipients/:rid/cancel', ...team, async (req, res) => {
  const order = await findAccessible(req);
  const set = await Order.findOneAndUpdate(
    {_id: order._id, recipients: {$elemMatch: {_id: isId(req.params.rid) ? req.params.rid : null, status: 'address'}}},
    {$set: {'recipients.$.status': 'cancelled'}, $unset: {'recipients.$.linkHash': 1}},
    {new: true},
  );
  if (!set) throw conflict('NOT_WAITING', 'Only someone still without an address can be taken off');
  audit(req, 'giftox.recipient-off', `#${order.orderNo}`, req.params.rid);
  orderUpdate(
    set,
    'A person taken off',
    'One recipient never gave an address, so their box was not sent. Ask us about a refund for it.',
  );
  res.json({data: set});
});
