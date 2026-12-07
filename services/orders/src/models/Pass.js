// Pirento Pass: one price for a Pirento AI plan and a Pirento Vault plan together, made by a superadmin and bought
// from the wallet. `PassBuy` is one purchase, saved before the money moves, with which plan has been given so far.
import mongoose from 'mongoose';

export const Pass = mongoose.model(
  'Pass',
  new mongoose.Schema(
    {
      name: {type: String, required: true, maxlength: 40},
      price: {type: Number, required: true, min: 100}, // paise
      months: {type: Number, required: true, min: 1, max: 24},
      ai: {_id: false, planId: String, name: String}, // the Pirento AI plan it gives
      vault: {_id: false, planId: String, name: String}, // the Pirento Vault plan it gives
      active: {type: Boolean, default: true},
    },
    {timestamps: true},
  ),
);

export const PassBuy = mongoose.model(
  'PassBuy',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      passId: {type: String, required: true},
      name: String,
      months: Number,
      amount: Number, // paise
      ref: {type: String, required: true, unique: true}, // pass-<user>-<pass>-<India day>: the wallet ref too
      paid: {type: Boolean, default: false},
      ai: {_id: false, planId: String, given: {type: Boolean, default: false}},
      vault: {_id: false, planId: String, given: {type: Boolean, default: false}},
    },
    {timestamps: true},
  ),
);
