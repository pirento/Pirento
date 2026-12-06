// A client a person bills from Pirento Black: who an invoice and a statement are made out to.
import mongoose from 'mongoose';

export const Client = mongoose.model(
  'BlackClient',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      name: {type: String, required: true},
      gstin: String,
      state: String,
      address: String,
      email: String,
      phone: String,
    },
    {timestamps: true},
  ),
);
