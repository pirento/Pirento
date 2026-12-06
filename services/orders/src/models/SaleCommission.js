// A Pirento One member's commission on a wallet sale (a plan, a place, carbon credits, a month of API calls) by
// their client: made from the sale's invoice, held SALE_HOLD_DAYS, then paid once unless it was refunded.
import mongoose from 'mongoose';

export const SaleCommission = mongoose.model(
  'SaleCommission',
  new mongoose.Schema(
    {
      ref: {type: String, required: true, unique: true}, // the sale's invoice ref: one commission per sale
      invoiceNo: String,
      userId: {type: String, required: true, index: true}, // the member
      clientId: String,
      key: {type: String, required: true}, // ONE_LINES key
      sale: {type: Number, required: true}, // paise the client paid
      pct: Number,
      amount: {type: Number, required: true}, // gross share, paise
      tds: {type: Number, default: 0},
      status: {type: String, enum: ['held', 'paying', 'paid', 'void'], default: 'held', index: true},
      payAfter: {type: Date, required: true},
      lockUntil: Date,
      paidAt: Date,
      reason: String, // why it was void
    },
    {timestamps: true},
  ),
);
