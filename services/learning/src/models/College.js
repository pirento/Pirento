// A college on Pirento Intern: its placement officer (TPO) asks, staff approve, and students join with its code
// to let the college see their progress (exams, certificates, the programme, applications).
import mongoose from 'mongoose';

export const College = mongoose.model(
  'College',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true}, // the TPO's account
      email: String,
      name: {type: String, required: true, maxlength: 120},
      city: {type: String, required: true, maxlength: 60},
      website: {type: String, default: '', maxlength: 300},
      contactName: {type: String, required: true, maxlength: 80},
      phone: {type: String, required: true, maxlength: 15},
      code: {type: String, unique: true, sparse: true}, // students join with it, once approved
      status: {type: String, enum: ['requested', 'approved', 'rejected', 'suspended'], default: 'requested'},
      note: {type: String, default: ''},
    },
    {timestamps: true},
  ),
);

/** A student who joined a college with its code: their consent for it to see their progress. One college each. */
export const CollegeMember = mongoose.model(
  'CollegeMember',
  new mongoose.Schema(
    {
      collegeId: {type: String, required: true, index: true},
      userId: {type: String, required: true, unique: true},
      email: String,
      rollNo: {type: String, default: '', maxlength: 30},
    },
    {timestamps: true},
  ),
);
