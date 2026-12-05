// A person's business as it prints on the invoices they make in Pirento Black: name, GSTIN, state, address and the
// invoice number prefix. One per person.
import mongoose from 'mongoose';

export const Business = mongoose.model(
  'BlackBusiness',
  new mongoose.Schema(
    {
      _id: String, // the userId
      name: {type: String, required: true},
      gstin: String,
      state: {type: String, required: true},
      address: String,
      prefix: {type: String, default: 'INV'},
    },
    {timestamps: true},
  ),
);
