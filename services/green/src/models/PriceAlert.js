// A person's price alert: tell me once the price is at or above (or at or under) this. Fires once, then stops.
import mongoose from 'mongoose';

export const PriceAlert = mongoose.model(
  'PriceAlert',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      dir: {type: String, enum: ['above', 'below'], required: true},
      price: {type: Number, required: true, min: 1}, // paise per credit
      active: {type: Boolean, default: true, index: true},
      firedAt: Date,
    },
    {timestamps: true},
  ),
);
