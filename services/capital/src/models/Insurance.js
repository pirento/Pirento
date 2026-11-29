// A borrower's credit insurance, bought through Pirento Capital from the insurer's API (lib/insurer.js). Everyone
// who takes udhar needs an active policy whose cover is at least what they owe.
import mongoose from 'mongoose';

/** pending: premium taken, the insurer not answered yet (issued again with the same reference) · active · failed. */
export const Insurance = mongoose.model(
  'Insurance',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      insurer: {type: String, required: true},
      quoteId: {type: String, required: true},
      policyNo: String,
      cover: {type: Number, required: true}, // paise
      premium: {type: Number, required: true}, // paise, taken from the wallet
      startsOn: Date,
      expiresOn: Date,
      status: {type: String, enum: ['pending', 'active', 'failed'], default: 'pending', index: true},
      reason: {type: String, default: ''},
    },
    {timestamps: true},
  ),
);

/** The largest cover among the person's active policies (0 with none). */
export async function coverOf(userId, now = new Date()) {
  const p = await Insurance.findOne({userId, status: 'active', expiresOn: {$gt: now}})
    .sort({cover: -1})
    .lean();
  return p?.cover ?? 0;
}
export const insured = (userId) => coverOf(userId).then((c) => c > 0);
