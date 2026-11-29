// One purchase on udhar: added by the shop, approved by the customer with their Bharat ID PIN, billed at month end.
import mongoose from 'mongoose';

export const Entry = mongoose.model(
  'Entry',
  new mongoose.Schema(
    {
      linkId: {type: String, required: true, index: true},
      merchantId: {type: String, required: true, index: true},
      customerId: {type: String, required: true, index: true},
      amount: {type: Number, required: true, min: 100}, // paise
      note: {type: String, default: ''},
      status: {type: String, enum: ['pending', 'approved', 'declined', 'cancelled'], default: 'pending', index: true},
      approvedAt: {type: Date, index: true},
      billId: {type: String, index: true}, // set once the month's bill takes it
      addedBy: String, // who on the business's team added it
    },
    {timestamps: true},
  ),
);
