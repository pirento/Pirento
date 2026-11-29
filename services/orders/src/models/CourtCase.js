// A court case a customer follows: its CNR number, court and the next hearing, kept by them or by our team on their
// order, with reminders before each hearing. Looking cases up on eCourts is Expected.
import mongoose from 'mongoose';

export const CourtCase = mongoose.model(
  'CourtCase',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      orderId: String, // the Legal order it belongs to, when our team handles it
      title: {type: String, required: true},
      cnr: {type: String, default: ''}, // eCourts' 16-character case number
      court: {type: String, default: ''},
      nextHearing: {type: Date, index: true},
      hearings: [{_id: false, at: Date, note: String, by: String}], // past and planned, with what happened
      closed: {type: Boolean, default: false},
    },
    {timestamps: true},
  ),
);
