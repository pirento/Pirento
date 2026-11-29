// A document a person makes themselves (DIY_TEMPLATES): their answers, paid from the wallet, signed by every party
// with Aadhaar eSign on Digio (on an e-stamp when one is set up). Pirento keeps the answers, not the signed PDF:
// that is streamed from Digio.
import mongoose from 'mongoose';

export const DiyDoc = mongoose.model(
  'DiyDoc',
  new mongoose.Schema(
    {
      no: {type: Number, required: true, unique: true},
      userId: {type: String, required: true, index: true},
      template: {type: String, required: true},
      values: {type: Object, required: true},
      price: {type: Number, required: true}, // paise
      status: {type: String, enum: ['paying', 'signing', 'signed', 'failed'], default: 'paying', index: true},
      digio: {_id: false, docId: String, status: String, stamped: Boolean},
      signers: [{_id: false, role: String, name: String, mobile: String}],
    },
    {timestamps: true},
  ),
);
