// One learning run per day: the row's unique id (the India date) is how the copies behind the load balancer agree
// that only one of them runs it.
import mongoose from 'mongoose';

export const LearnRun = mongoose.model(
  'LearnRun',
  new mongoose.Schema(
    {
      _id: String, // YYYY-MM-DD
      proposed: {type: Number, default: 0},
      looked: {type: Object}, // how much evidence it read
      error: String,
    },
    {timestamps: true},
  ),
);
