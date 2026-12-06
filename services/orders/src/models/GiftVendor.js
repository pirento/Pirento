// A supplier of Giftox boxes and items: who to call when stock runs low.
import mongoose from 'mongoose';

export const GiftVendor = mongoose.model(
  'GiftVendor',
  new mongoose.Schema(
    {
      name: {type: String, required: true, maxlength: 120},
      contact: {type: String, maxlength: 80},
      phone: {type: String, maxlength: 20},
      email: {type: String, maxlength: 120},
      notes: {type: String, maxlength: 500},
      leadDays: {type: Number, min: 0, max: 90}, // how long they take to deliver to us
    },
    {timestamps: true},
  ),
);
