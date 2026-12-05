// Giftox's price settings, one row: discounts by number of boxes on one order, and the packing fee of a box a
// customer puts together. Both empty until finance sets them.
import mongoose from 'mongoose';

export const GiftSettings = mongoose.model(
  'GiftSettings',
  new mongoose.Schema(
    {
      _id: {type: String, default: 'main'},
      bulkTiers: {type: [{_id: false, min: Number, pct: Number}], default: []},
      customFee: {type: Number, default: 0, min: 0}, // paise
    },
    {timestamps: true},
  ),
);

export const giftSettings = () =>
  GiftSettings.findOneAndUpdate({_id: 'main'}, {$setOnInsert: {bulkTiers: []}}, {upsert: true, new: true}).lean();
