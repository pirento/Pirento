// A file a person gives Pirento Black to read: a sales invoice's client copy, a purchase bill or a bank statement.
// The file is sealed with BLACK_FILE_KEY; what was read from it is kept for the person to check and correct.
import mongoose from 'mongoose';

export const Upload = mongoose.model(
  'BlackUpload',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      kind: {type: String, enum: ['sale', 'purchase', 'statement'], required: true},
      name: String,
      type: String,
      file: {_id: false, iv: Buffer, tag: Buffer, data: Buffer, blobKey: String},
      status: {type: String, enum: ['reading', 'read', 'failed'], default: 'reading'},
      reason: String,
      clientId: String, // a sales copy, once tied to a client
      // An invoice or bill as read: the other party, its number and date, and the amounts in paise.
      bill: {
        _id: false,
        party: String,
        gstin: String,
        number: String,
        date: String,
        taxable: Number,
        cgst: Number,
        sgst: Number,
        igst: Number,
        total: Number,
      },
      bank: String, // a statement's bank and account, as read (last digits only)
      source: String, // a row imported from billing software (REGISTER_SOURCES); such a row has no file
    },
    {timestamps: true},
  ),
);
