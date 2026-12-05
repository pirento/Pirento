// A count with a limit, one document per key (a member's bookings on an India day), taken in one update.
import mongoose from 'mongoose';

export const OneCount = mongoose.model(
  'OneCount',
  new mongoose.Schema({_id: String, n: {type: Number, default: 0}, at: {type: Date, expires: 3 * 86_400}}),
);

/** Takes one of `limit` under `key`; false when they are used up. */
export async function takeOne(key, limit) {
  try {
    await OneCount.updateOne(
      {_id: key, n: {$lt: limit}},
      {$inc: {n: 1}, $setOnInsert: {at: new Date()}},
      {upsert: true},
    );
    return true;
  } catch (err) {
    if (err.code === 11000) return false; // at the limit: the filter missed and the upsert met the existing key
    throw err;
  }
}
