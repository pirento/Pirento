// Pirento Black's settings, set by finance and superadmins in admin → Pirento Black: the price of each document
// (no price, not on sale) and the e-stamps Pirento keeps with Digio (a state, a stamp value, Digio's tag and what the
// person pays for it), the price of each piece of professionals' work and their daily limit. Pirento never works out a
// stamp duty itself.
import mongoose from 'mongoose';

const Settings = mongoose.model(
  'BlackSettings',
  new mongoose.Schema(
    {
      _id: {type: String, default: 'settings'},
      docPrices: {type: Map, of: Number, default: {}}, // template id → paise
      stamps: [{_id: false, state: String, value: Number, tag: String, price: Number}],
      workPrices: {type: Map, of: Number, default: {}}, // PRICED_WORK kind → paise (no price: not charged)
      proLimit: Number, // paise of charged work a professional may run up in one day; none: no limit
    },
    {timestamps: true},
  ),
);

export const readSettings = async () =>
  (await Settings.findById('settings').lean()) ?? {docPrices: {}, stamps: [], workPrices: {}};
export const saveSettings = (set) =>
  Settings.findOneAndUpdate({_id: 'settings'}, {$set: set}, {upsert: true, new: true}).lean();
