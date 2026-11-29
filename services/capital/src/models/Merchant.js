// A shop that gives udhar through Pirento Capital: asked for by a Bharat ID holder, approved by the team.
import mongoose from 'mongoose';

/** requested → approved | rejected; approved ⇄ paused (a paused shop adds no new entries). */
export const MERCHANT_STATUSES = ['requested', 'approved', 'rejected', 'paused'];

export const Merchant = mongoose.model(
  'Merchant',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true},
      shopName: {type: String, required: true},
      category: {type: String, default: ''},
      address: {type: String, required: true},
      city: {type: String, default: ''},
      gstin: {type: String, default: ''},
      status: {type: String, enum: MERCHANT_STATUSES, default: 'requested', index: true},
      reason: {type: String, default: ''}, // why the team rejected or paused it
    },
    {timestamps: true},
  ),
);
