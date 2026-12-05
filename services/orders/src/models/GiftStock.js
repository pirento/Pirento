// How many of each Giftox box or item are on the shelf, the level that warns the team, and who supplies it.
// A box with no row (or stock null) is not counted and never sells out.
import mongoose from 'mongoose';

export const GiftStock = mongoose.model(
  'GiftStock',
  new mongoose.Schema(
    {
      _id: String, // a box's catalogue slug, or `item:<GiftItem id>`
      stock: {type: Number, default: null, min: 0},
      lowAt: {type: Number, default: 5, min: 0},
      vendorId: String,
    },
    {timestamps: true},
  ),
);
