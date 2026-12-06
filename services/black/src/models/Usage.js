// One piece of charged work a professional did for a client: it goes on their bill for that India day. `ref` names
// the work (black-doc-<id>, read-<uploadId>, …), so it is charged once however often it is retried.
import mongoose from 'mongoose';

export const Usage = mongoose.model(
  'BlackUsage',
  new mongoose.Schema(
    {
      proId: {type: String, required: true},
      day: {type: String, required: true}, // YYYY-MM-DD, India
      kind: {type: String, required: true}, // WORK_KINDS
      ref: {type: String, required: true, unique: true},
      clientId: String,
      client: String, // the client's name as it was
      note: String,
      amount: {type: Number, required: true}, // paise
      billId: String,
    },
    {timestamps: true},
  ).index({proId: 1, day: 1}),
);
