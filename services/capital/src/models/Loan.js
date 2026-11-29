// A P2P udhar between two people, with no interest: offered by the lender, accepted by the borrower.
import mongoose from 'mongoose';

export const Loan = mongoose.model(
  'Loan',
  new mongoose.Schema(
    {
      no: {type: Number, required: true, unique: true},
      lenderId: {type: String, required: true, index: true},
      borrowerId: {type: String, required: true, index: true},
      amount: {type: Number, required: true, min: 100}, // paise
      note: {type: String, default: ''},
      dueAt: {type: Date, required: true},
      status: {
        type: String,
        enum: ['offered', 'active', 'paid', 'defaulted', 'declined', 'cancelled'],
        default: 'offered',
        index: true,
      },
      billId: String, // the repayment, made when the loan is accepted
      sign: {_id: false, docId: String, docToken: String, identifier: String}, // the borrower's Aadhaar eSign, above the threshold
    },
    {timestamps: true},
  ),
);
