// The daily reconciliation (lib/recon.js): one ReconRun per India day, and a ReconItem for each payment that did
// not match (Razorpay has it and we do not, the amounts differ, or we have it and Razorpay does not), until a
// finance person resolves it with a note.
import mongoose from 'mongoose';

export const ReconRun = mongoose.model(
  'ReconRun',
  new mongoose.Schema(
    {
      _id: String, // the India day, YYYY-MM-DD
      status: {type: String, enum: ['running', 'done', 'failed'], default: 'running'},
      startedAt: Date,
      razorpay: {_id: false, count: Number, amount: Number}, // captured payments that day, paise
      matched: {_id: false, count: Number, amount: Number},
      problems: Number,
      by: String, // a staffer who ran it by hand; empty for the daily job
      error: String,
    },
    {timestamps: true},
  ),
);

export const ReconItem = mongoose.model(
  'ReconItem',
  new mongoose.Schema(
    {
      day: {type: String, index: true},
      kind: {type: String, enum: ['unknown', 'amount', 'missing']},
      paymentId: String,
      amount: Number, // what Razorpay captured, paise
      ours: Number, // what our order or top-up says, paise
      orderNo: Number,
      topupId: String,
      resolved: {_id: false, by: String, at: Date, note: String},
    },
    {timestamps: true},
  ).index({day: 1, kind: 1, paymentId: 1}, {unique: true}),
);
