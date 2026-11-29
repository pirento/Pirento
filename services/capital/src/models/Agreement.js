// A person's yearly credit agreement with Pirento Capital: signed once with Aadhaar eSign on an e-stamp (Digio),
// it sets the limit their udhar may reach and runs 12 months; then a new one is signed.
import mongoose from 'mongoose';

/** requested: sent for eSign · signed (active between startsAt and endsAt) · cancelled. */
export const Agreement = mongoose.model(
  'Agreement',
  new mongoose.Schema(
    {
      no: {type: Number, required: true, unique: true},
      userId: {type: String, required: true, index: true},
      limit: {type: Number, required: true}, // paise: the most the person's udhar may reach under it
      fee: {type: Number, default: 0}, // paise taken from the wallet when it was sent
      policyNo: String, // the credit insurance it was signed with
      status: {type: String, enum: ['requested', 'signed', 'cancelled'], default: 'requested', index: true},
      sign: {_id: false, docId: String, docToken: String, identifier: String},
      startsAt: Date,
      endsAt: {type: Date, index: true},
    },
    {timestamps: true},
  ),
);

/** The agreement in force now, if any (the latest signed one that has not ended). */
export const activeAgreement = (userId, now = new Date()) =>
  Agreement.findOne({userId, status: 'signed', startsAt: {$lte: now}, endsAt: {$gt: now}})
    .sort({startsAt: -1})
    .lean();
