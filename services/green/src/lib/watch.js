// What happens when the team sets a new price: price alerts that reach it fire once, and open limit orders that it
// fills trade at it (only while the market is open). Every step is claimed by a conditional update.
import {alertFires, limitFills} from '@pirento/shared';
import {LimitOrder} from '../models/LimitOrder.js';
import {PriceAlert} from '../models/PriceAlert.js';
import {alertHit, limitDone} from './notices.js';
import {trade} from './trade.js';

export async function afterPrice(m, open) {
  const price = m.price;
  for (const a of await PriceAlert.find({active: true}).lean()) {
    if (!alertFires(a, price)) continue;
    const fired = await PriceAlert.updateOne({_id: a._id, active: true}, {$set: {active: false, firedAt: new Date()}});
    if (fired.modifiedCount) alertHit(a, price);
  }
  if (!open) return;
  for (const o of await LimitOrder.find({status: 'open'}).lean()) {
    if (!limitFills(o, price)) continue;
    const mine = await LimitOrder.updateOne({_id: o._id, status: 'open'}, {$set: {status: 'running'}});
    if (!mine.modifiedCount) continue;
    try {
      const t = await trade(o.userId, o.side, o.units, m);
      await LimitOrder.updateOne({_id: o._id}, {$set: {status: 'done', tradeId: String(t._id)}});
      limitDone(o, price, null);
    } catch (err) {
      await LimitOrder.updateOne({_id: o._id}, {$set: {status: 'failed', reason: err.message.slice(0, 200)}});
      limitDone(o, price, err.message);
    }
  }
}
