// A date a person wants to be reminded of before it comes (a festival, a colleague's work anniversary), for gifts.
import mongoose from 'mongoose';

export const GiftReminder = mongoose.model(
  'GiftReminder',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      title: {type: String, required: true, maxlength: 80},
      kind: String, // one of OCCASIONS
      date: {type: String, required: true}, // YYYY-MM-DD
      yearly: {type: Boolean, default: true},
      sentFor: String, // the occurrence (YYYY-MM-DD) last reminded of
    },
    {timestamps: true},
  ),
);
