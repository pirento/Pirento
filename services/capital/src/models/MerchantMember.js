// A person who works for a Capital business besides its owner: a manager or a cashier. One business per person.
import mongoose from 'mongoose';

export const MEMBER_ROLES = ['manager', 'cashier'];

export const MerchantMember = mongoose.model(
  'MerchantMember',
  new mongoose.Schema(
    {
      merchantId: {type: String, required: true, index: true},
      userId: {type: String, required: true, unique: true},
      email: {type: String, required: true},
      role: {type: String, enum: MEMBER_ROLES, required: true},
      addedBy: {type: String, required: true},
    },
    {timestamps: true},
  ),
);
