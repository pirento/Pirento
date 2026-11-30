// An Aadhaar OTP the holder runs on Digio to prove it is them for one action: a new PIN when the old one is
// forgotten, opening an ID they froze, or a new mobile (which must be the one linked to their Aadhaar). Used once.
import mongoose from 'mongoose';

export const HOLDER_CHECKS = ['pin', 'unfreeze', 'mobile'];

export const HolderCheck = mongoose.model(
  'HolderCheck',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      purpose: {type: String, enum: HOLDER_CHECKS, required: true},
      mobile: String, // the new mobile, for a mobile change
      provider: {type: String, required: true},
      requestId: {type: String, required: true},
      usedAt: {type: Date, default: null},
      expiresAt: {type: Date, required: true},
    },
    {timestamps: true},
  ),
);
