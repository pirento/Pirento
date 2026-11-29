// A shop that gives udhar through Pirento Capital: asked for by a Bharat ID holder, approved by the team.
import mongoose from 'mongoose';

/** requested → approved | rejected; approved ⇄ paused (a paused shop adds no new entries). */
export const MERCHANT_STATUSES = ['requested', 'approved', 'rejected', 'paused'];

export const Merchant = mongoose.model(
  'Merchant',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true},
      // The company, as given at onboarding (fields and checks in MERCHANT_FIELDS, @pirento/shared).
      legalName: {type: String, default: ''},
      shopName: {type: String, required: true}, // the trade name customers know
      businessType: {type: String, default: ''},
      category: {type: String, default: ''},
      gstin: {type: String, default: '', index: true},
      pan: {type: String, default: ''},
      udyam: {type: String, default: ''},
      address: {type: String, required: true},
      city: {type: String, default: ''},
      state: {type: String, default: ''},
      pincode: {type: String, default: ''},
      phone: {type: String, default: ''},
      email: {type: String, default: ''},
      website: {type: String, default: ''},
      // The owner, from their issued Bharat ID when they applied.
      owner: {_id: false, name: String, bharatId: String},
      consentAt: Date, // when they accepted the terms for businesses
      submittedAt: Date,
      decidedAt: Date,
      status: {type: String, enum: MERCHANT_STATUSES, default: 'requested', index: true},
      reason: {type: String, default: ''}, // why the team rejected or paused it
    },
    {timestamps: true},
  ),
);
