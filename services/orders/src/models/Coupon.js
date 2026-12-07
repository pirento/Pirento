// A discount code set up in admin.
import mongoose from 'mongoose';

/**
 * A discount code. `percent` takes value% off; `flat` takes value rupees off.
 * Optional limits: one product, a minimum order, a number of uses, an end date.
 */
export const Coupon = mongoose.model(
  'Coupon',
  new mongoose.Schema(
    {
      code: {type: String, required: true, unique: true, uppercase: true, trim: true},
      kind: {type: String, enum: ['percent', 'flat'], required: true},
      value: {type: Number, required: true, min: 1},
      product: String, // a product slug, or empty for every product
      minAmount: {type: Number, default: 0}, // rupees
      maxUses: {type: Number, default: 0}, // 0 = no limit
      uses: {type: Number, default: 0},
      expiresAt: Date,
      active: {type: Boolean, default: true},
      createdBy: String,
      maxOffRupees: Number, // a percent code takes at most this much off
      // Customer referral: an invite code belongs to `referrerId` (one each) and works only on a first order; a
      // reward code works only for `ownerId`, once, and is made at most once per friend's order (`rewardFor`).
      referrerId: {type: String, unique: true, sparse: true},
      ownerId: {type: String, index: true, sparse: true},
      rewardFor: {type: String, unique: true, sparse: true},
    },
    {timestamps: true},
  ),
);
