// A Razorpay dispute (chargeback, pre-arbitration, arbitration, fraud, retrieval) on a card or UPI payment, kept
// from its webhooks for admin → Disputes: what was taken back, by when to answer, the order or wallet top-up it
// was for, and the team's notes. The answer itself goes in Razorpay's dashboard.
import mongoose from 'mongoose';

export const Dispute = mongoose.model(
  'Dispute',
  new mongoose.Schema(
    {
      _id: String, // Razorpay's dispute id (disp_…)
      paymentId: {type: String, index: true},
      amount: Number, // paise
      deducted: Number, // paise Razorpay held back
      reason: String,
      phase: String,
      status: {type: String, index: true}, // open, under_review, action_required, won, lost, closed
      respondBy: Date,
      orderId: String,
      orderNo: Number,
      topupId: String, // a wallet top-up instead of an order
      userId: String,
      events: [{_id: false, event: String, at: {type: Date, default: Date.now}}],
      notes: [{_id: false, by: String, body: String, at: {type: Date, default: Date.now}}],
    },
    {timestamps: true},
  ),
);
