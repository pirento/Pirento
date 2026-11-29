// A browser that has opened this person's vault (a short hash of its user agent, never the agent or the IP), so a
// new one can be told to the owner. Deleted with the account.
import mongoose from 'mongoose';

export const VaultDevice = mongoose.model(
  'VaultDevice',
  new mongoose.Schema(
    {userId: {type: String, required: true}, hash: {type: String, required: true}},
    {timestamps: true},
  ).index({userId: 1, hash: 1}, {unique: true}),
);
