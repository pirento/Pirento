// A professional's eNACH mandate on Digio: lets Pirento take a daily bill from their bank when the wallet is short.
import mongoose from 'mongoose';

export const ProMandate = mongoose.model(
  'BlackProMandate',
  new mongoose.Schema(
    {
      _id: String, // the professional's userId
      digioId: String,
      token: String,
      umrn: String,
      maxAmount: {type: Number, required: true}, // paise
      status: {type: String, enum: ['requested', 'active', 'failed', 'cancelled'], default: 'requested'},
    },
    {timestamps: true},
  ),
);
