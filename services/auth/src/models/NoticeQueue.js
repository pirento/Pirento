// An SMS or WhatsApp held back by quiet hours (21:00 to 08:00 India time): sent by the auth service's sweep once
// `sendAt` passes, after checking the person's choices again. Deleted with the account.
import mongoose from 'mongoose';

export const NoticeQueue = mongoose.model(
  'NoticeQueue',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      noticeId: String,
      channel: {type: String, enum: ['sms', 'whatsapp']},
      row: {event: String, brand: String, label: String, big: String, note: String, link: String},
      sendAt: {type: Date, required: true},
    },
    {timestamps: true},
  ).index({sendAt: 1}),
);
