// A limit order: buy these credits once the price is at or under the limit, or sell them at or over it. Tried each
// time the team sets a new price, claimed open → running by a conditional update so it trades once.
import mongoose from 'mongoose';

export const LimitOrder = mongoose.model(
  'LimitOrder',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      side: {type: String, enum: ['buy', 'sell'], required: true},
      units: {type: Number, required: true, min: 1},
      limit: {type: Number, required: true, min: 1}, // paise per credit
      status: {type: String, enum: ['open', 'running', 'done', 'failed', 'cancelled'], default: 'open', index: true},
      tradeId: String,
      reason: String, // why it failed (the wallet refused, not enough credits)
    },
    {timestamps: true},
  ),
);
