// The browsers a person has approved Capital udhar from, remembered only as a hash (deviceHash, @pirento/shared).
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {userId: {type: String, required: true}, hash: {type: String, required: true}},
  {timestamps: true},
);
schema.index({userId: 1, hash: 1}, {unique: true});

export const CapitalDevice = mongoose.model('CapitalDevice', schema);
