// What one person owes and when: a shop's monthly total, or a P2P loan. Collected on its due date, wallet first.
import mongoose from 'mongoose';

/**
 * open: made, waiting for the customer's signature · signed · collecting: a bank (eNACH) debit is under way ·
 * paid · defaulted: unpaid past the grace; Capital stops for the person until it is paid.
 */
export const BILL_STATUSES = ['open', 'signed', 'collecting', 'paid', 'defaulted'];

const schema = new mongoose.Schema(
  {
    no: {type: Number, required: true, unique: true},
    kind: {type: String, enum: ['shop', 'p2p'], required: true},
    customerId: {type: String, required: true, index: true}, // who pays
    payeeId: {type: String, required: true, index: true}, // who is paid: the shop owner or the lender
    merchantId: String,
    linkId: String,
    loanId: String,
    month: String, // YYYY-MM, India time, for a shop bill
    total: {type: Number, required: true, min: 1}, // paise
    fee: {type: Number, default: 0}, // Pirento's, taken from the payee when it settles
    dueAt: {type: Date, required: true, index: true},
    status: {type: String, enum: BILL_STATUSES, default: 'open', index: true},
    sign: {
      _id: false,
      method: {type: String, enum: ['pin', 'aadhaar', 'esign']}, // pin: the PIN and birth date
      at: Date,
      docId: String, // Digio's document id for an Aadhaar eSign
      docToken: String,
      identifier: String, // the mobile Digio signs with
    },
    via: {type: String, enum: ['wallet', 'mandate']},
    mandateDebitId: String,
    tries: {type: Number, default: 0},
    lockUntil: Date, // a copy of the job holds the bill while it moves money
    nextTryAt: Date,
    paidAt: Date,
    defaultedAt: Date,
    payeePaid: {type: Boolean, default: false}, // the payee's share has landed (a bank debit pays them later)
    // The team's notes from collection calls, oldest first.
    notes: [{_id: false, by: String, text: String, at: Date}],
  },
  {timestamps: true},
);
// One bill per shop and month, whichever copy of the job makes it.
schema.index({linkId: 1, month: 1}, {unique: true, partialFilterExpression: {kind: 'shop'}});
schema.index({loanId: 1}, {unique: true, partialFilterExpression: {kind: 'p2p'}});

export const Bill = mongoose.model('Bill', schema);
