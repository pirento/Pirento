// One look-up of a person by a shop or a lender: the code sent to them, then 30 minutes to act once it is read out.
import mongoose from 'mongoose';

export const Check = mongoose.model(
  'Check',
  new mongoose.Schema(
    {
      byUserId: {type: String, required: true, index: true},
      purpose: {type: String, enum: ['shop', 'p2p'], required: true},
      targetId: {type: String, required: true},
      channel: {type: String, enum: ['mobile', 'email'], required: true},
      verifiedAt: Date,
      expiresAt: {type: Date, required: true, expires: 0}, // Mongo deletes it after this
    },
    {timestamps: true},
  ),
);
