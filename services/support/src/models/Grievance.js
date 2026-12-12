// A complaint to the grievance officer from /grievance, by anyone, signed in or not: kept apart from tickets, with
// its own number and legal times (GRIEVANCE in @pirento/shared). Deleted with the account by its email.
import mongoose from 'mongoose';
import {GRIEVANCE_STATUSES, GRIEVANCE_TOPIC_IDS} from '@pirento/shared';

export const Grievance = mongoose.model(
  'Grievance',
  new mongoose.Schema(
    {
      grievanceNo: {type: Number, required: true, unique: true},
      name: {type: String, required: true, maxlength: 100},
      email: {type: String, required: true, index: true},
      phone: String,
      topic: {type: String, enum: GRIEVANCE_TOPIC_IDS},
      ref: {type: String, maxlength: 40}, // the order, ticket or Bharat ID number it is about
      text: {type: String, required: true, maxlength: 4000},
      status: {type: String, enum: GRIEVANCE_STATUSES, default: 'received', index: true},
      ackDueAt: Date,
      dueAt: Date,
      acknowledgedAt: Date,
      closedAt: Date,
      answer: {type: String, maxlength: 4000}, // what the officer decided, emailed to them
      handledBy: String,
      notes: [{_id: false, by: String, body: String, at: {type: Date, default: Date.now}}], // team only
    },
    {timestamps: true},
  ),
);
