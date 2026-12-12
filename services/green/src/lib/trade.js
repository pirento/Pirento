// One buy or sell at today's price, shared by the trade route and by limit orders when the price moves.
// A buy saves its trade, then debits the wallet by its ref; a sell takes the credits in one conditional update,
// then credits the wallet (an unpaid sell stays owed and is paid again on the next look). A trade a crash left
// pending is settled by sweepTrades.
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

  // Sell: the trade is saved first, then the credits leave in one conditional update (never below zero) that also
  // writes the trade's id on the holding, so a crash between the two steps can be told apart by the sweep.
  const t = await Trade.create({userId, side, units, price: m.price, amount, status: 'pending'});
  const held = await Holding.findOneAndUpdate({userId, units: {$gte: units}}, [
    {
      $set: {
        cost: {$subtract: ['$cost', {$round: [{$multiply: ['$cost', {$divide: [units, '$units']}]}, 0]}]},
        units: {$subtract: ['$units', units]},
        sold: {$slice: [{$concatArrays: [{$ifNull: ['$sold', []]}, [t._id]]}, -SOLD_KEPT]},
      },
    },
  ]);
  if (!held) {
    await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'failed'}});
    throw new ApiError(400, 'NOT_ENOUGH_CREDITS', `You hold fewer than ${credits(units)} credits`);
  }
  await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'owed'}});
  await payOwed(userId);
  return Trade.findById(t._id).lean();
}

// The last sells written on a holding: far more than can be pending at once for one person.
const SOLD_KEPT = 50;

/** A paid buy becomes done once, and only that one step adds its credits to the holding. */
async function finishBuy(t) {
  const won = await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'done'}});
  if (won.modifiedCount) {
    await Holding.updateOne({userId: t.userId}, {$inc: {units: t.units, cost: t.amount}}, {upsert: true});
    bought(t);
  }
}

/**
 * Trades a crash left pending, older than 5 minutes (well past a live request). A buy asks the wallet's ledger
 * whether its debit landed: paid ones get their credits, unpaid ones fail. A sell asks its holding whether its
 * credits left: those are owed and paid, the rest fail. So money and credits never part.
 */
export async function sweepTrades(now = new Date()) {
  const stuck = await Trade.find({status: 'pending', createdAt: {$lt: new Date(now - 5 * MINUTE)}})
    .limit(100)
    .lean();
  const buys = stuck.filter((t) => t.side === 'buy');
  const paid = buys.length
    ? new Set(await callService(config.walletUrl, '/internal/refunded', {refs: buys.map((t) => `green-buy-${t._id}`)}))
    : new Set();
  for (const t of stuck) {
    const happened =
      t.side === 'buy' ? paid.has(`green-buy-${t._id}`) : await Holding.exists({userId: t.userId, sold: t._id});
    if (!happened) await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'failed'}});
    else if (t.side === 'buy') await finishBuy(t);
    else {
      await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'owed'}});
      await payOwed(t.userId);
    }
  }
  return stuck.length;
}

export const startTradeSweep = () => runEvery('green pending trades', 10 * MINUTE, sweepTrades);

export const mustBeOpen = (open) => {
  if (!open) throw conflict('MARKET_CLOSED', 'The carbon market is closed just now');
};
