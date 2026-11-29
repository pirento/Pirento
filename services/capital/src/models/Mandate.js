// A person's eNACH mandate on Digio: lets Pirento take a due bill from their bank when the wallet is short.
import mongoose from 'mongoose';

export const Mandate = mongoose.model(
  'Mandate',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true},
      digioId: String,
      token: String,
      umrn: String, // the bank's mandate reference once registered
      maxAmount: {type: Number, required: true}, // paise
      status: {type: String, enum: ['requested', 'active', 'failed', 'cancelled'], default: 'requested'},
    },
    {timestamps: true},
  ),
);
