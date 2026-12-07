// Called by other services only. Account deletion: refused while the person holds credits or is owed a sale.
// Pirento AI reads a short summary of a person's own Green.
import {Router} from 'express';
import {z} from 'zod';
import {conflict, exportRoute, requireInternal, validate} from '@pirento/shared/server';
import {Claim} from '../models/Claim.js';
import {Holding} from '../models/Holding.js';
import {Trade} from '../models/Trade.js';
import {LimitOrder} from '../models/LimitOrder.js';
import {PriceAlert} from '../models/PriceAlert.js';
import {market} from '../models/Market.js';
import {costOf, credits} from '../lib/credits.js';
import {growing} from '../lib/trees.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

/** The person's own records for their data download (auth's /auth/me/export). */
exportRoute(internalRoutes, (userId) => ({
  holding: Holding.find({userId}),
  trades: Trade.find({userId}),
  claims: Claim.find({userId}),
  priceAlerts: PriceAlert.find({userId}),
  limitOrders: LimitOrder.find({userId}),
}));

internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  if (await Holding.exists({userId, units: {$gt: 0}}))
    throw conflict('CREDITS_HELD', 'Sell your carbon credits before deleting the account.');
  if (await Trade.exists({userId, status: {$in: ['pending', 'owed']}}))
    throw conflict('TRADE_OPEN', 'A carbon credit trade is still being settled. Try again shortly.');
  // Trades stay as the market's ledger, tied only to the anonymous account id.
  await Promise.all([
    Holding.deleteMany({userId}),
    Claim.deleteMany({userId}),
    PriceAlert.deleteMany({userId}),
    LimitOrder.deleteMany({userId}),
  ]);
  res.json({data: {forgotten: true}});
});

/** Pirento AI's look at a person's own Green: credits and their value today, trees growing. Summaries only. */
internalRoutes.post(
  '/internal/assistant',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const {userId} = req.body;
    const m = await market();
    const [holding, trees] = await Promise.all([Holding.findOne({userId}).lean(), growing(userId, m.rates ?? {})]);
    const units = holding?.units ?? 0;
    res.json({
      data: {
        credits: credits(units),
        valueRupees: m.price ? costOf(units, m.price, 'sell') / 100 : null,
        marketOpen: Boolean(m.open),
        trees: Array.isArray(trees) ? trees.length : trees,
        links: {overview: '/green/dashboard', market: '/green/dashboard/market', trees: '/green/dashboard/trees'},
      },
    });
  },
);
