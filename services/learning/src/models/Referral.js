// A friend brought to the programme: once they buy a paid place, both get the credit set on that length. One
// referral per friend (unique), so the credit goes once whatever retries.
import mongoose from 'mongoose';

export const Referral = mongoose.model(
  'Referral',
  new mongoose.Schema(
    {
      referrerId: {type: String, required: true, index: true},
      refereeId: {type: String, required: true, unique: true},
      enrolmentId: String,
      amount: Number, // paise, to each
      paid: {type: Boolean, default: false},
    },
    {timestamps: true},
  ),
);

/** A referral code (derived from the account) and whose it is, saved when first shown. */
export const RefCode = mongoose.model(
  'RefCode',
  new mongoose.Schema({_id: String, userId: {type: String, required: true}}),
);
