// A signed-in person's side of the market: their credits, trades and trees, buying, selling and claiming.
import {Router} from 'express';
import {z} from 'zod';
import {badInput, conflict, notFound, validate} from '@pirento/shared/server';
import {costOf} from '../lib/credits.js';
import {payOwed} from '../lib/money.js';
import {mustBeOpen, trade} from '../lib/trade.js';
import {growing} from '../lib/trees.js';
import {Claim} from '../models/Claim.js';
import {Holding} from '../models/Holding.js';
import {market} from '../models/Market.js';
import {Trade} from '../models/Trade.js';
import {tradingOpen} from './market.routes.js';

export const tradeRoutes = Router();

tradeRoutes.get('/me', async (req, res) => {
  const userId = req.user.sub;
  await payOwed(userId);
  const m = await market();
  const [holding, trades, trees] = await Promise.all([
    Holding.findOne({userId}).lean(),
    Trade.find({userId}).sort({createdAt: -1}).limit(30).lean(),
    growing(userId, m.rates ?? {}),
  ]);
  const units = holding?.units ?? 0;
  res.json({
    data: {
      units,
      cost: holding?.cost ?? 0,
      value: m.price ? costOf(units, m.price, 'sell') : null,
      trades,
      trees,
    },
  });
});

tradeRoutes.post(
  '/trade',
  validate(z.object({side: z.enum(['buy', 'sell']), units: z.number().int().min(1).max(1_000_000)})),
  async (req, res) => {
    const userId = req.user.sub;
    const {side, units} = req.body;
    const m = await market();
    mustBeOpen(await tradingOpen(m));
    res.status(201).json({data: await trade(userId, side, units, m)});
  },
);

/** Moves what one planted sponsorship has grown into the holding. */
tradeRoutes.post('/claims/:orderId', async (req, res) => {
  const userId = req.user.sub;
  const m = await market();
  const tree = (await growing(userId, m.rates ?? {})).find((t) => t.orderId === req.params.orderId);
  if (!tree) throw notFound('No planted sponsorship of yours has this id');
  if (tree.growingUnits < 1) throw badInput('Nothing has grown since the last claim yet');
  const now = new Date();
  const claim = await Claim.findOne({orderId: tree.orderId}).lean();
  // The first claim inserts (a unique orderId stops a second one); later ones move lastClaimAt only if nobody did.
  const moved = claim
    ? (
        await Claim.updateOne(
          {_id: claim._id, lastClaimAt: claim.lastClaimAt},
          {$set: {lastClaimAt: now}, $inc: {claimedUnits: tree.growingUnits}},
        )
      ).modifiedCount
    : await Claim.create({userId, orderId: tree.orderId, lastClaimAt: now, claimedUnits: tree.growingUnits}).then(
        () => 1,
        (err) => (err.code === 11000 ? 0 : Promise.reject(err)),
      );
  if (!moved) throw conflict('ALREADY_CLAIMED', 'These credits were just claimed');
  await Holding.updateOne({userId}, {$inc: {units: tree.growingUnits}}, {upsert: true});
  const trade = await Trade.create({
    userId,
    side: 'claim',
    units: tree.growingUnits,
    status: 'done',
    orderNo: tree.orderNo,
  });
  res.status(201).json({data: trade});
});
