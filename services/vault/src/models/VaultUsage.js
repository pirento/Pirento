// Per person: bytes kept (the quota is taken and given back in single atomic updates), the running Vault plan, and
// the unlock epoch.
import mongoose from 'mongoose';

export const VaultUsage = mongoose.model(
  'VaultUsage',
  new mongoose.Schema({
    userId: {type: String, required: true, unique: true},
    used: {type: Number, default: 0},
    epoch: {type: Number, default: 0}, // raised by "lock everywhere": unlocks made before it stop working
    plan: {_id: false, id: String, name: String, until: Date, storageMb: Number, nominees: Number, family: Number},
    people: {_id: false, nominee: Number, trusted: Number, family: Number}, // slots taken, against the plan's limits
    lastPurchase: String, // the wallet ref of the last plan bought, so a retry applies once
  }),
);
