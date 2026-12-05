// One buy or sell at today's price, shared by the trade route and by limit orders when the price moves.
// A buy saves its trade, then debits the wallet by its ref; a sell takes the credits in one conditional update,
// then credits the wallet (an unpaid sell stays owed and is paid again on the next look).
import {ApiError, badInput, conflict} from '@pirento/shared/server';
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
    // shortcut: a crash between the debit and here leaves the trade pending with money taken; add a sweep that
    // re-runs debit (a no-op by ref) and finishes pending trades before going past a demo.
    const won = await Trade.updateOne({_id: t._id, status: 'pending'}, {$set: {status: 'done'}});
    if (won.modifiedCount) {
      await Holding.updateOne({userId}, {$inc: {units, cost: amount}}, {upsert: true});
      bought(t);
    }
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

export const mustBeOpen = (open) => {
  if (!open) throw conflict('MARKET_CLOSED', 'The carbon market is closed just now');
};
