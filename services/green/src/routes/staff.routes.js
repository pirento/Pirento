// The team's side of the market: set the price, open or close it, set each drive's growth rate, and watch trades.
import {Router} from 'express';
import {z} from 'zod';
import {ACCESS, audit, requireRole, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Holding} from '../models/Holding.js';
import {Market, market} from '../models/Market.js';
import {PricePoint} from '../models/PricePoint.js';
import {Trade} from '../models/Trade.js';
import {afterPrice} from '../lib/watch.js';
import {tradingOpen} from './market.routes.js';

export const staffRoutes = Router();
// Prices are finance's and superadmins' work, as in Services & prices.
staffRoutes.use('/staff', requireRole(...ACCESS.pricing));

// A trade this size or more in the last week is listed for the team to look at (paise: ₹50,000).
const BIG_TRADE = 5_000_000;

staffRoutes.get('/staff/market', async (_req, res) => {
  const [m, held, volume, recent, big] = await Promise.all([
    market(),
    Holding.aggregate([
      {$match: {units: {$gt: 0}}},
      {$group: {_id: null, holders: {$sum: 1}, units: {$sum: '$units'}}},
    ]),
    Trade.aggregate([
      {$match: {status: {$in: ['done', 'owed']}}},
      {$group: {_id: '$side', units: {$sum: '$units'}, amount: {$sum: '$amount'}, count: {$sum: 1}}},
    ]),
    Trade.find({}).sort({createdAt: -1}).limit(50).lean(),
    Trade.find({amount: {$gte: BIG_TRADE}, createdAt: {$gte: new Date(Date.now() - 7 * 86_400_000)}})
      .sort({amount: -1})
      .limit(20)
      .lean(),
  ]);
  // Who set each recent price, for the team's record (the public chart carries no names).
  const prices = await PricePoint.find({}, {_id: 0, price: 1, by: 1, at: 1}).sort({at: -1}).limit(20).lean();
  res.json({
    data: {
      price: m.price ?? null,
      open: m.open,
      tradingOn: config.tradingOn,
      rates: m.rates ?? {}, // lean: a plain object
      holders: held[0]?.holders ?? 0,
      unitsHeld: held[0]?.units ?? 0,
      volume: Object.fromEntries(volume.map(({_id, ...v}) => [_id, v])),
      owed: await Trade.countDocuments({status: 'owed'}),
      recent,
      big,
      bigFrom: BIG_TRADE,
      prices,
    },
  });
});

staffRoutes.put(
  '/staff/market',
  validate(z.object({price: z.number().int().min(1).max(100_000_000).optional(), open: z.boolean().optional()})),
  async (req, res) => {
    const {price, open} = req.body;
    const before = await market();
    const m = await Market.findOneAndUpdate(
      {_id: 'market'},
      {$set: {...(price !== undefined && {price}), ...(open !== undefined && {open})}},
      {new: true},
    ).lean();
    if (price !== undefined && price !== before.price) {
      await PricePoint.create({price, by: req.user.email});
      audit(req, 'green.price', 'carbon market', `₹${before.price / 100 || '—'} → ₹${price / 100} per credit`);
    }
    if (open !== undefined && open !== before.open) audit(req, open ? 'green.open' : 'green.close', 'carbon market');
    // Alerts and limit orders watch the price (and the market opening); run in the background so the save never waits.
    if ((price !== undefined && price !== before.price) || (open && !before.open)) {
      tradingOpen(m)
        .then((open) => afterPrice(m, open))
        .catch((err) => console.error('green watch', err.message));
    }
    res.json({data: {price: m.price ?? null, open: m.open}});
  },
);

staffRoutes.put(
  '/staff/rates',
  validate(z.object({slug: z.string().regex(/^green-[a-z0-9-]{1,80}$/), rate: z.number().min(0).max(10)})),
  async (req, res) => {
    const {slug, rate} = req.body;
    await market();
    await Market.updateOne({_id: 'market'}, {$set: {[`rates.${slug}`]: rate}});
    audit(req, 'green.rate', slug, `${rate} credits per tree per year`);
    res.json({data: {slug, rate}});
  },
);
