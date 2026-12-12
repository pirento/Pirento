// Called by the auth service when an account is deleted. Orders stay for accounts and tax records,
// but without the person: their email, their checkout answers, their messages and their documents go.
import {Router} from 'express';
import {GreenMember} from '../models/GreenMember.js';
import {GreenPlan} from '../models/GreenPlan.js';
import {GreenSeat} from '../models/GreenSeat.js';
import {GreenTeam} from '../models/GreenTeam.js';
import {remindEvents, runPlans, tellAnniversaries, tellChecksDue} from '../lib/greenPlus.js';
import {z} from 'zod';
import {DIY_TEMPLATES, GREEN_DONATION, greenCertNo, hasGreenCert, oneCertNo} from '@pirento/shared';
import {dropFiles, exportRoute, isId, notFound, requireInternal, validate} from '@pirento/shared/server';
import {orderFacts} from '../lib/facts.js';
import {creditSaleRefund, issueSaleInvoice} from '../lib/invoices.js';
import {ConsultSlot} from '../models/ConsultSlot.js';
import {CourtCase} from '../models/CourtCase.js';
import {DiyDoc} from '../models/DiyDoc.js';
import {Order} from '../models/Order.js';
import {Shipment} from '../models/Shipment.js';
import {Invoice} from '../models/Invoice.js';
import {OrderFile} from '../models/OrderFile.js';
import {Partner} from '../models/Partner.js';
import {Client} from '../models/Client.js';
import {SaleCommission} from '../models/SaleCommission.js';
import {sweepSaleCommissions} from '../lib/one.js';
import {remindGiftDates} from '../lib/giftox.js';
import {GiftReminder} from '../models/GiftReminder.js';
import {PassBuy} from '../models/Pass.js';
import {Coupon} from '../models/Coupon.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

/** The person's own records for their data download (auth's /auth/me/export). */
exportRoute(internalRoutes, (userId) => ({
  orders: Order.find({userId}),
  invoices: Invoice.find({userId}),
  shipments: Shipment.find({userId}),
  courtCases: CourtCase.find({userId}),
  documents: DiyDoc.find({userId}),
  oneMembership: Partner.find({userId}), // the PAN leaves sealed: scrub drops it
  passes: PassBuy.find({userId}),
  referralCodes: Coupon.find({$or: [{referrerId: userId}, {ownerId: userId}]}),
}));

/** The wallet reports a sale paid from it (a plan, a place, carbon credits): its invoice, issued once per ref. */
internalRoutes.post(
  '/internal/invoices/sale',
  validate(
    z.object({
      ref: z.string().min(1).max(120),
      userId: z.string().min(1).max(40),
      amount: z.number().int().positive(),
      note: z.string().max(200).default(''),
      at: z.coerce.date().optional(),
    }),
  ),
  async (req, res) => {
    const invoice = await issueSaleInvoice(req.body);
    if (!invoice) throw notFound('Not a sale that is invoiced');
    res.json({data: {invoiceNo: invoice.invoiceNo}});
  },
);

/** The wallet paid a sale back (`refund-<ref>`): its invoice gets a credit note. */
internalRoutes.post(
  '/internal/invoices/sale-refund',
  validate(z.object({ref: z.string().min(1).max(120)})),
  async (req, res) => {
    const note = await creditSaleRefund(req.body.ref);
    res.json({data: {creditNote: note?.creditNote?.no ?? null}});
  },
);

internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  const stored = await OrderFile.find({userId, blobKey: {$exists: true}}, {blobKey: 1}).lean();
  await Promise.all([
    // A courier tracking number leads to their address, so it goes with the answers.
    Order.updateMany(
      {userId},
      {
        $set: {email: `deleted-${userId}@deleted.invalid`, intake: {}},
        $unset: {'fulfilment.tracking': 1, details: 1},
      },
    ),
    // What they wrote to the team goes too; the team's side of the conversation stays as a record of the work.
    Order.updateMany(
      {userId},
      {$set: {'messages.$[mine].body': '[removed when the account was deleted]'}},
      {arrayFilters: [{'mine.from': 'customer'}]},
    ),
    OrderFile.deleteMany({userId}),
    PassBuy.deleteMany({userId}), // the invoice stays, as a tax record
    Coupon.deleteMany({$or: [{referrerId: userId}, {ownerId: userId}]}), // their invite code and earned codes
    // Invoices are tax records and stay, like the orders; the email and mobile on them go.
    Invoice.updateMany(
      {userId},
      {$set: {'buyer.email': `deleted-${userId}@deleted.invalid`}, $unset: {'buyer.phone': 1}},
    ),
    // A parcel's address and mobile are theirs; the parcel stays as a record of what was sent.
    Shipment.updateMany({userId}, {$set: {'to.name': 'Deleted account'}, $unset: {'to.address': 1, 'to.mobile': 1}}),
    Partner.deleteMany({userId}),
    // Pirento Legal: their court cases and own documents go; a booked slot forgets who booked it; a rating keeps
    // only its stars.
    CourtCase.deleteMany({userId}),
    DiyDoc.deleteMany({userId}),
    ConsultSlot.updateMany({userId}, {$unset: {userId: 1}}),
    Order.updateMany({userId, 'rating.comment': {$exists: true}}, {$unset: {'rating.comment': 1}}),
    // Commission not yet in their wallet is dropped: the account is going, and a credit would reopen its wallet.
    Order.updateMany({'commission.userId': userId, 'commission.paid': {$ne: true}}, {$unset: {commission: 1}}),
    SaleCommission.updateMany(
      {userId, status: {$in: ['held', 'paying']}},
      {$set: {status: 'void', reason: 'Account deleted'}},
    ),
    SaleCommission.updateMany({clientId: userId}, {$unset: {clientId: 1}}),
    // Who was whose client: theirs as a member and as a client.
    Client.deleteMany({$or: [{userId}, {partnerUserId: userId}]}),
    // Giftox: their saved dates, and the people they sent gifts to (names, mobiles, emails and addresses).
    GiftReminder.deleteMany({userId}),
    Order.updateMany(
      {userId, 'recipients.0': {$exists: true}},
      {
        $set: {'recipients.$[].name': 'Deleted account'},
        $unset: {
          'recipients.$[].mobile': 1,
          'recipients.$[].email': 1,
          'recipients.$[].address': 1,
          'recipients.$[].pincode': 1,
          'recipients.$[].linkHash': 1,
        },
      },
    ),
    // Green: their monthly plan (it holds their answers), seats at planting days, teams, and gift pages.
    GreenPlan.deleteMany({userId}),
    GreenSeat.deleteMany({userId}),
    GreenMember.deleteMany({userId}),
    GreenTeam.find({ownerId: userId}, {_id: 1})
      .lean()
      .then((teams) =>
        Promise.all([
          GreenMember.deleteMany({teamId: {$in: teams.map((t) => String(t._id))}}),
          GreenTeam.deleteMany({ownerId: userId}),
        ]),
      ),
    Order.updateMany({userId, greenGift: {$exists: true}}, {$unset: {greenGift: 1}}),
  ]);
  await dropFiles(stored);
  res.json({data: {forgotten: true}});
});

/** Pirento Green's timed work at a chosen time: monthly plans, anniversaries, planting days, checks due. */
internalRoutes.post('/internal/green/run', validate(z.object({at: z.coerce.date().optional()})), async (req, res) => {
  const at = req.body.at ?? new Date();
  res.json({
    data: {
      plans: await runPlans(at),
      anniversaries: await tellAnniversaries(at),
      events: await remindEvents(at),
      checks: await tellChecksDue(at),
    },
  });
});

/** Giftox's saved-date reminders at a chosen time: the daily job, run by the tests. */
internalRoutes.post('/internal/giftox/run', validate(z.object({at: z.coerce.date().optional()})), async (req, res) => {
  res.json({data: {reminded: await remindGiftDates(req.body.at ?? new Date())}});
});

/** Pirento One's wallet-sale commissions at a chosen time: the hourly job, run by the tests. */
internalRoutes.post('/internal/one/run', validate(z.object({at: z.coerce.date().optional()})), async (req, res) => {
  res.json({data: await sweepSaleCommissions(req.body.at ?? new Date())});
});

/** Pirento AI's look at a person's own orders: number, service, status and amount of the latest ten. */
internalRoutes.post(
  '/internal/assistant',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const orders = await Order.find(
      {userId: req.body.userId},
      {orderNo: 1, product: 1, serviceName: 1, status: 1, amount: 1, createdAt: 1, invoiceNo: 1},
    )
      .sort({createdAt: -1})
      .limit(10)
      .lean();
    // Parcels too, so "where is my box?" has an answer: status, Blue Dart's words and the latest scan.
    const parcels = await Shipment.find(
      {orderId: {$in: orders.map((o) => String(o._id))}, status: {$ne: 'cancelled'}},
      {orderId: 1, awb: 1, status: 1, said: 1, scans: {$slice: 1}},
    ).lean();
    res.json({
      data: orders.map((o) => {
        const parcel = parcels.find((p) => p.orderId === String(o._id));
        return {
          orderNo: o.orderNo,
          product: o.product,
          service: o.serviceName,
          status: o.status,
          rupees: o.amount / 100,
          placed: o.createdAt,
          link: `/${o.product}/dashboard/orders/${o._id}`,
          ...(o.invoiceNo && {invoice: o.invoiceNo, invoiceLink: `/${o.product}/dashboard/receipts/${o._id}`}),
          ...(parcel && {
            parcel: {
              courier: 'Blue Dart',
              waybill: parcel.awb ?? 'not booked yet',
              status: parcel.status,
              latest: parcel.scans?.[0]
                ? `${parcel.scans[0].text}, ${parcel.scans[0].place} (${parcel.scans[0].at})`
                : parcel.said,
            },
          }),
        };
      }),
    });
  },
);

/** Pirento AI's partner coach: the person's Pirento One code, plan and the orders their code brought (no buyers). */
internalRoutes.post(
  '/internal/partner-summary',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const partner = await Partner.findOne({userId: req.body.userId}).lean();
    if (!partner) return res.json({data: null});
    const orders = await Order.find(
      {ref: partner.code},
      {serviceName: 1, product: 1, status: 1, commission: 1, createdAt: 1},
    )
      .sort({createdAt: -1})
      .limit(100)
      .lean();
    res.json({
      data: {
        code: partner.code,
        plan: partner.plan?.name ?? 'Free',
        referredOrders: orders.map((o) => ({
          service: o.serviceName,
          product: o.product,
          status: o.status,
          commissionRupees: o.commission?.amount ? o.commission.amount / 100 : 0,
          at: o.createdAt,
        })),
      },
    });
  },
);

/** Pirento AI's admin answers: live order counts by status and product, and paid orders waiting over 3 days. */
internalRoutes.post('/internal/staff-summary', validate(z.object({}).passthrough()), async (_req, res) => {
  const stale = new Date(Date.now() - 3 * 86_400_000);
  const [byStatus, waiting, today] = await Promise.all([
    Order.aggregate([{$group: {_id: {status: '$status', product: '$product'}, n: {$sum: 1}}}]),
    Order.find(
      {status: {$in: ['paid', 'in_progress']}, updatedAt: {$lt: stale}},
      {orderNo: 1, product: 1, serviceName: 1, status: 1, updatedAt: 1},
    )
      .sort({updatedAt: 1})
      .limit(20)
      .lean(),
    Order.countDocuments({createdAt: {$gte: new Date(new Date().toISOString().slice(0, 10))}}),
  ]);
  res.json({
    data: {
      byStatus: byStatus.map((r) => ({...r._id, count: r.n})),
      placedToday: today,
      waitingOver3Days: waiting.map(({_id, ...o}) => o),
    },
  });
});

/** Pirento AI's look at one order for its own customer (the Legal tools); anyone else's order is not found. */
internalRoutes.post(
  '/internal/order-summary',
  validate(z.object({orderId: z.string().min(1).max(40), userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const order = isId(req.body.orderId) && (await Order.findById(req.body.orderId));
    if (!order || order.userId !== req.body.userId) throw notFound('Order not found');
    res.json({data: await orderFacts(order)});
  },
);

// Planted tree investments: these grow carbon credits (donated trees grow none for the giver).
const GROWING = {
  product: 'green',
  serviceSlug: {$ne: GREEN_DONATION.slug},
  status: {$in: ['paid', 'in_progress', 'completed']},
  'fulfilment.site': {$exists: true},
};

/** Everyone with planted trees that grow credits, for Green's monthly "ready to claim" notice. */
internalRoutes.post('/internal/green-tree-owners', validate(z.object({}).passthrough()), async (_req, res) => {
  res.json({data: await Order.distinct('userId', GROWING)});
});

/**
 * Pirento Green's market: a person's planted sponsorships, the trees its credits grow from. Only paid orders with a
 * planting record count, and growth starts on the planting date the team wrote (or when they wrote it).
 */
internalRoutes.post(
  '/internal/green-trees',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const orders = await Order.find(
      {...GROWING, userId: req.body.userId},
      {orderNo: 1, serviceSlug: 1, serviceName: 1, quantity: 1, fulfilment: 1},
    ).lean();
    res.json({
      data: orders.map((o) => ({
        orderId: String(o._id),
        orderNo: o.orderNo,
        slug: o.serviceSlug,
        name: o.serviceName,
        trees: o.quantity,
        site: o.fulfilment.site,
        plantedAt: o.fulfilment.plantedOn ? new Date(`${o.fulfilment.plantedOn}T00:00:00+05:30`) : o.fulfilment.at,
      })),
    });
  },
);

/**
 * Vault → From Pirento: the person's own papers here, as titles and links only (never the files): Green
 * certificates, the One member certificate, signed do-it-yourself documents and the team's files on their orders.
 */
internalRoutes.post('/internal/papers', validate(z.object({userId: z.string()})), async (req, res) => {
  const {userId} = req.body;
  const [green, partner, diy, files] = await Promise.all([
    Order.find({userId, product: 'green', 'fulfilment.site': {$exists: true}, status: {$ne: 'cancelled'}}).lean(),
    Partner.findOne({userId}, {code: 1, createdAt: 1, removed: 1}).lean(),
    DiyDoc.find({userId, status: 'signed'}, {template: 1, updatedAt: 1}).lean(),
    OrderFile.find({userId, from: 'team'}, {orderId: 1, name: 1, createdAt: 1}).sort({createdAt: -1}).limit(100).lean(),
  ]);
  const orders = files.length
    ? await Order.find({_id: {$in: [...new Set(files.map((f) => f.orderId))]}}, {product: 1, orderNo: 1}).lean()
    : [];
  const orderOf = new Map(orders.map((o) => [String(o._id), o]));
  res.json({
    data: [
      ...green.filter(hasGreenCert).map((o) => ({
        kind: 'Green certificate',
        title: o.serviceName,
        number: greenCertNo(o),
        link: `/green/dashboard/certificates/${o._id}`,
        at: o.fulfilment.at,
      })),
      ...(partner && !partner.removed?.at
        ? [
            {
              kind: 'Pirento One',
              title: 'Member certificate',
              number: oneCertNo(partner.code),
              link: '/one/dashboard/certificate',
              at: partner.createdAt,
            },
          ]
        : []),
      ...diy.map((d) => ({
        kind: 'Pirento Legal',
        title: DIY_TEMPLATES.find((t) => t.id === d.template)?.title ?? d.template,
        link: '/legal/dashboard/make',
        at: d.updatedAt,
      })),
      ...files
        .filter((f) => orderOf.has(f.orderId))
        .map((f) => {
          const o = orderOf.get(f.orderId);
          return {
            kind: 'From the team',
            title: f.name,
            number: `Order #${o.orderNo}`,
            link: `/${o.product}/dashboard/orders/${f.orderId}`,
            at: f.createdAt,
          };
        }),
    ],
  });
});

/** Admin → Notifications → Broadcast to the buyers of one product: who has an issued invoice for it. */
// shortcut: returns every buyer's id in one answer, fine to ~100k buyers; page it past that.
internalRoutes.post('/internal/buyers', validate(z.object({product: z.string().min(1).max(40)})), async (req, res) => {
  res.json({data: await Invoice.distinct('userId', {product: req.body.product, status: 'issued'})});
});
