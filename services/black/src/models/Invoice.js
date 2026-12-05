// A GST invoice a person makes for their client in Pirento Black. Seller, client and lines are fixed when made;
// it is cancelled, never edited or deleted. What has been received is counted from the matched statement lines.
import mongoose from 'mongoose';

const party = {_id: false, name: String, gstin: String, state: String, address: String};
const money = {taxable: Number, cgst: Number, sgst: Number, igst: Number};

export const Invoice = mongoose.model(
  'BlackInvoice',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      number: {type: String, required: true}, // <prefix>/<fy>/0001, unique per person
      fy: String,
      clientId: {type: String, index: true},
      seller: party,
      client: party,
      date: {type: String, required: true}, // YYYY-MM-DD
      due: String,
      lines: [{_id: false, desc: String, hsn: String, qty: Number, rate: Number, gst: Number, ...money}],
      totals: {_id: false, ...money, total: Number},
      notes: String,
      status: {type: String, enum: ['issued', 'cancelled'], default: 'issued'},
    },
    {timestamps: true},
  ).index({userId: 1, number: 1}, {unique: true}),
);
