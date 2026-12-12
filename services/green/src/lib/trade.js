// One buy or sell at today's price, shared by the trade route and by limit orders when the price moves.
// A buy saves its trade, then debits the wallet by its ref; a sell takes the credits in one conditional update,
// then credits the wallet (an unpaid sell stays owed and is paid again on the next look).
import {ApiError, MINUTE, badInput, callService, conflict, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {Holding} from '../models/Holding.js';
import {Trade} from '../models/Trade.js';
import {costOf, credits} from './credits.js';
import {debit, payOwed} from './money.js';
import {bought} from './notices.js';

export async function trade(userId, side, units, m) {
  const amount = costOf(units, m.price, side);
  if (amount < 1) throw badInput('That is too few credits to trade');

  if (side === 'buy') {
    // The trade is saved first, so its id makes the wallet debit happen once whatever the retries.
    const t = await Trade.create({userId, side, units, price: m.price, amount, status: 'pending'});
    try {
      await debit(t);
    } catch (err) {
      await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'failed'}});
      throw err;
    }
    await finishBuy(t);
    return {...t.toObject(), status: 'done'};
  }

  // Sell: the credits leave in one conditional update (never below zero), with their share of the cost.
  const held = await Holding.findOneAndUpdate({userId, units: {$gte: units}}, [
    {
      $set: {
        cost: {$subtract: ['$cost', {$round: [{$multiply: ['$cost', {$divide: [units, '$units']}]}, 0]}]},
        units: {$subtract: ['$units', units]},
      },
    },
  ]);
  if (!held) throw new ApiError(400, 'NOT_ENOUGH_CREDITS', `You hold fewer than ${credits(units)} credits`);
  const t = await Trade.create({userId, side, units, price: m.price, amount, status: 'owed'});
  await payOwed(userId);
  return Trade.findById(t._id).lean();
}

/** A paid buy becomes done once, and only that one step adds its credits to the holding. */
async function finishBuy(t) {
  const won = await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'done'}});
  if (won.modifiedCount) {
    await Holding.updateOne({userId: t.userId}, {$inc: {units: t.units, cost: t.amount}}, {upsert: true});
    bought(t);
  }
}

/**
 * Buys a crash left pending: the wallet's ledger says whether the debit landed. Paid ones get their credits,
 * unpaid ones fail, so money is never taken without credits. Older than 5 minutes, well past a live request.
 */
export async function sweepBuys(now = new Date()) {
  const stuck = await Trade.find({side: 'buy', status: 'pending', createdAt: {$lt: new Date(now - 5 * MINUTE)}})
    .limit(100)
    .lean();
  if (!stuck.length) return 0;
  const refs = stuck.map((t) => `green-buy-${t._id}`);
  const paid = new Set(await callService(config.walletUrl, '/internal/refunded', {refs}));
  for (const t of stuck) {
    if (paid.has(`green-buy-${t._id}`)) await finishBuy(t);
    else await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'failed'}});
  }
  return stuck.length;
}

export const startBuySweep = () => runEvery('green pending buys', 10 * MINUTE, sweepBuys);

export const mustBeOpen = (open) => {
  if (!open) throw conflict('MARKET_CLOSED', 'The carbon market is closed just now');
};
