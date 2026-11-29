// A shop that gives udhar through Pirento Capital: asked for by a Bharat ID holder, approved by the team.
import mongoose from 'mongoose';

/**
 * As Bharat ID for Business: requested (from the public page or the console) → invited (the team approved the
 * request; the account is made or found and gets a sign-in link) → live_review (the owner sent the details with
 * their issued Bharat ID) → approved (live). The team may reject a request or a live review; approved ⇄ paused (a
 * paused business adds no new entries).
 */
export const MERCHANT_STATUSES = ['requested', 'invited', 'live_review', 'approved', 'rejected', 'paused'];

export const Merchant = mongoose.model(
  'Merchant',
  new mongoose.Schema(
    {
      userId: {type: String, unique: true, sparse: true}, // empty until the team approves a public request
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
      email: {type: String, default: '', lowercase: true},
      contactName: {type: String, default: ''},
      website: {type: String, default: ''},
      // The owner, from their issued Bharat ID when they applied.
      owner: {_id: false, name: String, bharatId: String},
      consentAt: Date, // when they accepted the terms for businesses
      submittedAt: Date,
      invitedAt: Date, // the request was approved; the next step is the live review
      decidedAt: Date,
      code: {type: String, unique: true, sparse: true}, // the shop's QR: customers scan it to join (lib/team.js)
      status: {type: String, enum: MERCHANT_STATUSES, default: 'requested', index: true},
      reason: {type: String, default: ''}, // why the team rejected or paused it
    },
    {timestamps: true},
  ),
);
