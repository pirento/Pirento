// A browser's Web Push subscription: only its endpoint, since pushes carry no payload (the bell holds the words).
import mongoose from 'mongoose';

export const PushSub = mongoose.model(
  'PushSub',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      endpoint: {type: String, required: true, unique: true},
    },
    {timestamps: true},
  ),
);
