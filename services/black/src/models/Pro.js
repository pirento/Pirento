// A professional who works for clients on Pirento Black: a CA, an advocate or a tax professional, checked by our
// team before they may. `code` is what a person types to give them access to their own books; `held` is set while one
// of their daily bills is unpaid, and stops new charged work until it is paid.
import mongoose from 'mongoose';

export const Pro = mongoose.model(
  'BlackPro',
  new mongoose.Schema(
    {
      _id: String, // the userId
      kind: {type: String, enum: ['ca', 'advocate', 'tax'], required: true},
      name: {type: String, required: true},
      firm: String,
      regNo: {type: String, required: true},
      council: String, // an advocate's State Bar Council
      pan: {type: String, required: true},
      mobile: String,
      status: {type: String, enum: ['requested', 'approved', 'rejected', 'paused'], default: 'requested'},
      reason: String,
      code: {type: String, unique: true, sparse: true},
      held: {type: Boolean, default: false},
      decidedBy: String,
      decidedAt: Date,
    },
    {timestamps: true},
  ),
);
