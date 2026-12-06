// Saved replies the support team inserts into a ticket or WhatsApp answer, then edits before sending.
import mongoose from 'mongoose';

export const ReplyTemplate = mongoose.model(
  'ReplyTemplate',
  new mongoose.Schema(
    {
      title: {type: String, required: true, maxlength: 60},
      body: {type: String, required: true, maxlength: 1500},
      by: String, // the staffer who saved it last
    },
    {timestamps: true},
  ),
);
