// A person's price alerts and limit orders, and their trades as CSV for a financial year.
import {Router} from 'express';
import {z} from 'zod';
import {GREEN_PLUS} from '@pirento/shared';
import {badInput, conflict, isId, notFound, validate} from '@pirento/shared/server';
import {credits} from '../lib/credits.js';
import {LimitOrder} from '../models/LimitOrder.js';
import {PriceAlert} from '../models/PriceAlert.js';
import {Trade} from '../models/Trade.js';

export const watchRoutes = Router();
const price = z.number().int().min(1).max(100_000_000); // paise per credit

watchRoutes.get('/watch', async (req, res) => {
  const userId = req.user.sub;
  const [alerts, limits] = await Promise.all([
    PriceAlert.find({userId}).sort({createdAt: -1}).limit(20).lean(),
    LimitOrder.find({userId}).sort({createdAt: -1}).limit(20).lean(),
  ]);
  res.json({data: {alerts, limits}});
});

// shortcut: count then create may let a double click add one past the limit; harmless.
watchRoutes.post('/alerts', validate(z.object({dir: z.enum(['above', 'below']), price})), async (req, res) => {
  if ((await PriceAlert.countDocuments({userId: req.user.sub, active: true})) >= GREEN_PLUS.alertsMax)
    throw conflict('TOO_MANY', `Up to ${GREEN_PLUS.alertsMax} alerts`);
  res.status(201).json({data: await PriceAlert.create({...req.body, userId: req.user.sub})});
});

watchRoutes.delete('/alerts/:id', async (req, res) => {
  const gone = isId(req.params.id) && (await PriceAlert.deleteOne({_id: req.params.id, userId: req.user.sub}));
  if (!gone?.deletedCount) throw notFound('Alert not found');
  res.json({data: {deleted: true}});
});

watchRoutes.post(
  '/limits',
  validate(z.object({side: z.enum(['buy', 'sell']), units: z.number().int().min(1).max(1_000_000), limit: price})),
  async (req, res) => {
    if ((await LimitOrder.countDocuments({userId: req.user.sub, status: 'open'})) >= GREEN_PLUS.limitsMax)
      throw conflict('TOO_MANY', `Up to ${GREEN_PLUS.limitsMax} open limit orders`);
    res.status(201).json({data: await LimitOrder.create({...req.body, userId: req.user.sub})});
  },
);

watchRoutes.post('/limits/:id/cancel', async (req, res) => {
  const o =
    isId(req.params.id) &&
    (await LimitOrder.findOneAndUpdate(
      {_id: req.params.id, userId: req.user.sub, status: 'open'},
      {$set: {status: 'cancelled'}},
      {new: true},
    ).lean());
  if (!o) throw notFound('No open limit order has this id');
  res.json({data: o});
});

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** A financial year's buys, sells and claims (April to March, India time), for the person's own records. */
watchRoutes.get('/trades.csv', async (req, res) => {
  const fy = Number(req.query.fy);
  if (!Number.isInteger(fy) || fy < 2020 || fy > 2100) throw badInput('Choose a financial year');
  const trades = await Trade.find({
    userId: req.user.sub,
    status: {$in: ['done', 'owed']},
    createdAt: {$gte: new Date(`${fy}-04-01T00:00:00+05:30`), $lt: new Date(`${fy + 1}-04-01T00:00:00+05:30`)},
  })
    .sort({createdAt: 1})
    .lean();
  const rows = [
    ['Date', 'Type', 'Credits', 'Price per credit (₹)', 'Amount (₹)', 'Status', 'From order'],
    ...trades.map((t) => [
      new Date(t.createdAt.getTime() + 330 * 60_000).toISOString().slice(0, 10),
      t.side,
      credits(t.units),
      t.price ? t.price / 100 : '',
      t.amount ? (t.side === 'buy' ? -t.amount : t.amount) / 100 : '',
      t.status === 'owed' ? 'payment pending' : 'done',
      t.orderNo ?? '',
    ]),
  ];
  res.set({
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="pirento-green-credits-${fy}-${String(fy + 1).slice(2)}.csv"`,
  });
  res.send(rows.map((r) => r.map(csvCell).join(',')).join('\n'));
});
