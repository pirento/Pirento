// Keys of notices that must go at most once (a daily reminder, an hourly alert, a weekly warning): the unique _id
// is the lock, so every copy of every service may ask and only the first is sent. Forgotten after 40 days.
import mongoose from 'mongoose';

export const NoticeOnce = mongoose.model(
  'NoticeOnce',
  new mongoose.Schema({_id: {type: String}}, {timestamps: true}).index(
    {createdAt: 1},
    {expireAfterSeconds: 40 * 86_400},
  ),
);
