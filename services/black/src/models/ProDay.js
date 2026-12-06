// How much charged work a professional has run up on one India day, taken by one conditional update so the team's
// limit on unbilled work is never passed by two requests at once.
import mongoose from 'mongoose';

export const ProDay = mongoose.model(
  'BlackProDay',
  new mongoose.Schema({
    _id: String, // <proId>|<day>
    amount: {type: Number, default: 0},
    at: {type: Date, default: Date.now, expires: 7 * 86_400},
  }),
);
