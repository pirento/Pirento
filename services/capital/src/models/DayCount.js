// What one customer took on one India day across shops: entries added and which shops, for the team's daily limits.
// The limit is taken in one conditional update (lib/velocity.js); Mongo drops the row two days later.
import mongoose from 'mongoose';

export const DayCount = mongoose.model(
  'DayCount',
  new mongoose.Schema({
    _id: String, // <customerId>-<YYYY-MM-DD>
    entries: {type: Number, default: 0},
    shops: {type: [String], default: []},
    expiresAt: {type: Date, expires: 0},
  }),
);
