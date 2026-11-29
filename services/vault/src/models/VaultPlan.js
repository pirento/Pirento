// A paid Vault plan a superadmin offers: price in paise for `months`, with more room, nominees and family members.
import mongoose from 'mongoose';

export const VaultPlan = mongoose.model(
  'VaultPlan',
  new mongoose.Schema(
    {
      name: {type: String, required: true, maxlength: 40},
      price: {type: Number, required: true, min: 100},
      months: {type: Number, required: true, min: 1, max: 24},
      storageMb: {type: Number, required: true, min: 1},
      nominees: {type: Number, required: true, min: 1, max: 20},
      family: {type: Number, required: true, min: 0, max: 20},
      active: {type: Boolean, default: true},
    },
    {timestamps: true},
  ),
);
