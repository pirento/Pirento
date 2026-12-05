// Pirento One's settings, one document: TDS on commissions, the levels a member reaches with last month's sales,
// and how many bookings a member may make for clients in a day.
import mongoose from 'mongoose';

export const OneSettings = mongoose.model(
  'OneSettings',
  new mongoose.Schema({
    _id: {type: String, default: 'one'},
    tds: {
      _id: false,
      on: {type: Boolean, default: false},
      pct: {type: Number, default: 2}, // with a PAN (194H)
      noPanPct: {type: Number, default: 20}, // without one (206AA)
    },
    levels: {type: [{_id: false, name: String, minSales: Number, bonusPct: Number}], default: []}, // minSales paise
    bookingsPerDay: {type: Number, default: 20},
  }),
);

export const readOneSettings = async () => (await OneSettings.findById('one').lean()) ?? new OneSettings().toObject();
