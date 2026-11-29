// An announcement a superadmin sends to every customer or every staff member (admin → Notifications → Broadcast):
// what it says, to whom, and how far the sending got. Only one runs at a time (a partial unique index).
import mongoose from 'mongoose';

export const Broadcast = mongoose.model(
  'Broadcast',
  new mongoose.Schema(
    {
      audience: {type: String, enum: ['customers', 'staff'], required: true},
      label: {type: String, maxlength: 80},
      big: {type: String, maxlength: 80},
      note: {type: String, maxlength: 600},
      link: {type: String, maxlength: 300},
      status: {type: String, enum: ['running', 'done', 'failed'], default: 'running'},
      total: {type: Number, default: 0},
      sent: {type: Number, default: 0},
      by: String,
      error: String,
    },
    {timestamps: true},
  ).index({status: 1}, {unique: true, partialFilterExpression: {status: 'running'}}),
);
