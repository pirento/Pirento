// The one row of Pirento Capital settings the team sets: fees, grace days, thresholds and the maximum limit.
import mongoose from 'mongoose';
import {CAPITAL_DEFAULTS} from '@pirento/shared';

const fields = Object.fromEntries(
  Object.entries(CAPITAL_DEFAULTS).map(([k, v]) => [
    k,
    Array.isArray(v) ? {type: [Number], default: v} : {type: Number, default: v},
  ]),
);

export const Settings = mongoose.model(
  'CapitalSettings',
  new mongoose.Schema({_id: {type: String, default: 'settings'}, ...fields}, {timestamps: true}),
);

// Laid over the defaults: a row saved before a setting existed (lean reads skip schema defaults) still has every one.
export const settings = async () => ({
  ...CAPITAL_DEFAULTS,
  ...(await Settings.findOneAndUpdate(
    {_id: 'settings'},
    {$setOnInsert: {}},
    {upsert: true, new: true, setDefaultsOnInsert: true},
  ).lean()),
});
