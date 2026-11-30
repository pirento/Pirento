// A mentor's check-in with an intern on the programme: when, the call link, and the mentor's notes afterwards.
import mongoose from 'mongoose';

export const CheckIn = mongoose.model(
  'CheckIn',
  new mongoose.Schema(
    {
      enrolmentId: {type: String, required: true, index: true},
      userId: {type: String, required: true, index: true}, // the intern
      mentorId: {type: String, required: true},
      mentorName: String,
      at: {type: Date, required: true},
      link: {type: String, default: '', maxlength: 300},
      status: {type: String, enum: ['planned', 'done', 'missed'], default: 'planned'},
      notes: {type: String, default: '', maxlength: 2000}, // what was talked about and what to do next
    },
    {timestamps: true},
  ),
);
