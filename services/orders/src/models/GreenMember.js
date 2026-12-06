// A person in a Green team, joined with its code (their consent); unique per team and person.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    teamId: {type: String, required: true, index: true},
    userId: {type: String, required: true, index: true},
  },
  {timestamps: true},
);
schema.index({teamId: 1, userId: 1}, {unique: true});

export const GreenMember = mongoose.model('GreenMember', schema);
