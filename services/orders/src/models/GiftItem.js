// An item a customer may put in a box of their own (admin → Giftox): its name, price in paise and whether it is on offer.
// Its stock is a GiftStock row `item:<id>`.
import mongoose from 'mongoose';

export const GiftItem = mongoose.model(
  'GiftItem',
  new mongoose.Schema(
    {
      name: {type: String, required: true, maxlength: 80},
      about: {type: String, maxlength: 200},
      price: {type: Number, required: true, min: 100}, // paise
      active: {type: Boolean, default: true}, // switched off, never deleted: old orders name it
    },
    {timestamps: true},
  ),
);
