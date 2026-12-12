// Pirento Green's record, counted from its paid orders: trees sponsored and planted, per drive, for the home page and the team.
import {Router} from 'express';
import {greenCertNo, isDonation, parseGreenRef} from '@pirento/shared';
import {ACCESS, cached, notFound, productScope, requireAuth, requireRole} from '@pirento/shared/server';
import {PAID_STATUSES} from '../config.js';
import {Order} from '../models/Order.js';

export const greenRoutes = Router();

const PAID_GREEN = {product: 'green', status: {$in: PAID_STATUSES}};
// A sponsorship counts as planted once the team wrote its planting record (FULFILMENT.green).
const PLANTED = {'fulfilment.site': {$exists: true}};

/** Paid Green orders grouped by drive, with trees planted and the sponsors behind them. */
async function byDrive() {
  // Grouped by drive and sponsor first, so no list of people is ever held in memory.
  const [rows, [people]] = await Promise.all([
    Order.aggregate([
      {$match: PAID_GREEN},
      {
        $group: {
          _id: {slug: '$serviceSlug', userId: '$userId'},
          name: {$last: '$serviceName'},
          orders: {$sum: 1},
          trees: {$sum: '$quantity'},
          raised: {$sum: '$amount'},
          planted: {$sum: {$cond: [{$ifNull: ['$fulfilment.site', false]}, '$quantity', 0]}},
        },
      },
      {
        $group: {
          _id: '$_id.slug',
          name: {$last: '$name'},
          orders: {$sum: '$orders'},
          trees: {$sum: '$trees'},
          raised: {$sum: '$raised'},
          planted: {$sum: '$planted'},
          sponsors: {$sum: 1},
        },
      },
      {$sort: {trees: -1}},
    ]).allowDiskUse(true),
    Order.aggregate([{$match: PAID_GREEN}, {$group: {_id: '$userId'}}, {$count: 'n'}]).allowDiskUse(true),
  ]);
  const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
  return {
    totals: {
      orders: sum('orders'),
      trees: sum('trees'),
      planted: sum('planted'),
      raised: sum('raised'),
      sponsors: people?.n ?? 0,
    },
    drives: rows.map(({_id, ...r}) => ({slug: _id, ...r})),
  };
}

/** The public record: counts and the latest planting sites. Never a person, an amount or an order number. */
greenRoutes.get('/green/impact', async (_req, res) => {
  const data = await cached('green:impact', 300, async () => {
    const [{totals, drives}, recent] = await Promise.all([
      byDrive(),
      Order.find({...PAID_GREEN, ...PLANTED}, {serviceName: 1, quantity: 1, fulfilment: 1})
        .sort({'fulfilment.at': -1})
        .limit(6)
        .lean(),
    ]);
    return {
      trees: totals.trees,
      planted: totals.planted,
      sponsors: totals.sponsors,
      drives: drives.map((d) => ({slug: d.slug, name: d.name, trees: d.trees, planted: d.planted})),
      recent: recent.map((o) => ({
        drive: o.serviceName,
        trees: o.quantity,
        site: o.fulfilment.site,
        plantedOn: o.fulfilment.plantedOn ?? null,
      })),
    };
  });
  res.json({data});
});

/** The team's view: totals with money, per drive, and paid sponsorships still waiting for their planting record. */
greenRoutes.get('/staff/green', requireAuth, requireRole(...ACCESS.orders), async (req, res) => {
  const scope = productScope(req);
  if (scope && !scope.includes('green')) return res.json({data: {totals: null, drives: [], waiting: []}});
  const [summary, waiting] = await Promise.all([
    byDrive(),
    Order.find(
      {...PAID_GREEN, status: {$in: ['paid', 'in_progress']}, 'fulfilment.site': {$exists: false}},
      {orderNo: 1, serviceName: 1, quantity: 1, status: 1, createdAt: 1, assignee: 1},
    )
      .sort({createdAt: 1})
      .limit(100)
      .lean(),
  ]);
  // Money is for finance and superadmins, as on the other staff numbers; operations staff see trees only.
  if (!ACCESS.payments.includes(req.user.role)) {
    delete summary.totals.raised;
    for (const d of summary.drives) delete d.raised;
  }
  res.json({data: {...summary, waiting}});
});

/**
 * Public check of a Green certificate, by its number (PG-/PF-) or its order number. Shows what proves the trees were
 * planted, never the person or the amount. A cancelled order's certificate answers as no longer valid.
 */
greenRoutes.get('/green/certificates/:ref', async (req, res) => {
  const ref = parseGreenRef(req.params.ref);
  const order =
    ref &&
    (await Order.findOne(
      {
        orderNo: ref.orderNo,
        product: 'green',
        status: {$in: [...PAID_STATUSES, 'cancelled']},
        ...PLANTED,
      },
      {orderNo: 1, serviceSlug: 1, serviceName: 1, quantity: 1, status: 1, fulfilment: 1},
    ).lean());
  // A PG- number never finds a donation, nor a PF- number an investment.
  if (!order || (ref.donation !== null && ref.donation !== isDonation(order)))
    throw notFound('No Pirento Green certificate has this number');
  res.json({
    data: {
      number: greenCertNo(order),
      orderNo: order.orderNo,
      donation: isDonation(order),
      drive: order.serviceName,
      trees: order.quantity,
      site: order.fulfilment.site,
      plantedOn: order.fulfilment.plantedOn ?? null,
      issuedAt: order.fulfilment.at,
      valid: order.status !== 'cancelled',
    },
  });
});
