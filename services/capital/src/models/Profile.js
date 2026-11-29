// A person's Pirento credit profile: the score, stage and limit last worked out, and how much of the limit is in use.
import mongoose from 'mongoose';

export const Profile = mongoose.model(
  'Profile',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true},
      score: {type: Number, default: 300},
      stage: {type: Number, default: 5},
      limit: {type: Number, default: 0}, // paise
      used: {type: Number, default: 0, min: 0}, // paise: approved udhar and borrowed loans not yet repaid
      factors: [{_id: false, good: Boolean, text: String}],
      // The last default, kept after it is repaid so the history shows it.
      lastDefault: {_id: false, billNo: Number, amount: Number, at: Date, repaidAt: Date},
      refreshedAt: Date,
    },
    {timestamps: true},
  ),
);
