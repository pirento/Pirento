// Daily counts with a limit (files Pirento AI reads): one document per person, purpose and India day, taken by one
// conditional upsert so two requests never pass the limit.
import mongoose from 'mongoose';

const Quota = mongoose.model(
  'BlackQuota',
  new mongoose.Schema({
    _id: String,
    n: {type: Number, default: 0},
    at: {type: Date, default: Date.now, expires: 3 * 86_400},
  }),
);

/** Takes one of `limit` for this key; false when none are left. */
export async function takeQuota(key, limit) {
  try {
    return Boolean(
      await Quota.findOneAndUpdate({_id: key, n: {$lt: limit}}, {$inc: {n: 1}}, {upsert: true, new: true}),
    );
  } catch (err) {
    if (err.code === 11000) return false; // the day's document is full, so the upsert tried a second one
    throw err;
  }
}

export const giveBack = (key) => Quota.updateOne({_id: key, n: {$gt: 0}}, {$inc: {n: -1}});
