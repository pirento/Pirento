// A shop and a customer joined once the customer read out the OTP: the shop may then ask them to approve entries.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    merchantId: {type: String, required: true, index: true},
    merchantUserId: {type: String, required: true},
    customerId: {type: String, required: true, index: true},
    verifiedAt: {type: Date, required: true},
    status: {type: String, enum: ['active', 'closed'], default: 'active'},
    via: {type: String, enum: ['otp', 'qr'], default: 'otp'}, // the code read out at the shop, or the shop's QR
  },
  {timestamps: true},
);
schema.index({merchantId: 1, customerId: 1}, {unique: true});

export const Link = mongoose.model('Link', schema);
