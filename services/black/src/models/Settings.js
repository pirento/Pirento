// Pirento Black's settings, set by finance and superadmins in admin → Pirento Black: the price of each document
// (no price, not on sale) and the e-stamps Pirento keeps with Digio (a state, a stamp value, Digio's tag and what the
// person pays for it). Pirento never works out a stamp duty itself.
import mongoose from 'mongoose';

const Settings = mongoose.model(
  'BlackSettings',
  new mongoose.Schema(
    {
      _id: {type: String, default: 'settings'},
      docPrices: {type: Map, of: Number, default: {}}, // template id → paise
      stamps: [{_id: false, state: String, value: Number, tag: String, price: Number}],
    },
    {timestamps: true},
  ),
);

export const readSettings = async () => (await Settings.findById('settings').lean()) ?? {docPrices: {}, stamps: []};
export const saveSettings = (set) =>
  Settings.findOneAndUpdate({_id: 'settings'}, {$set: set}, {upsert: true, new: true}).lean();
