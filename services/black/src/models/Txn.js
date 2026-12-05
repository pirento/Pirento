// One line of a bank statement a person uploaded, and what it pays: a Pirento Black invoice or an uploaded bill.
import mongoose from 'mongoose';

export const Txn = mongoose.model(
  'BlackTxn',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      uploadId: {type: String, required: true, index: true},
      date: String,
      narration: String,
      amount: Number, // paise: + money in, − money out
      ref: String,
      match: {_id: false, kind: {type: String, enum: ['invoice', 'upload']}, id: String, by: String},
    },
    {timestamps: true},
  ).index({userId: 1, 'match.kind': 1, 'match.id': 1}),
);
