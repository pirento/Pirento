// A professional's bill for one India day's charged work, made the next day and taken from their wallet, or from
// their bank through the eNACH mandate when the wallet is short. One per professional and day.
import mongoose from 'mongoose';

export const ProBill = mongoose.model(
  'BlackProBill',
  new mongoose.Schema(
    {
      no: {type: Number, required: true, unique: true},
      proId: {type: String, required: true},
      day: {type: String, required: true},
      total: {type: Number, required: true}, // paise
      count: {type: Number, required: true},
      status: {type: String, enum: ['open', 'collecting', 'paid', 'failed'], default: 'open'},
      via: String, // wallet | mandate
      tries: {type: Number, default: 0},
      lockUntil: Date,
      nextTryAt: Date,
      mandateDebitId: String,
      reason: String,
      paidAt: Date,
    },
    {timestamps: true},
  ).index({proId: 1, day: 1}, {unique: true}),
);
