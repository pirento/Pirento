// One person in someone's family: invited by mobile, then joined (their consent) or turned down; either side may end it.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    ownerId: {type: String, required: true, index: true},
    memberId: {type: String, required: true, index: true},
    relation: {type: String, maxlength: 30, default: ''}, // the owner's own word: mother, son …
    status: {type: String, enum: ['invited', 'joined'], default: 'invited'},
    joinedAt: Date,
  },
  {timestamps: true},
);
schema.index({ownerId: 1, memberId: 1}, {unique: true});

export const FamilyLink = mongoose.model('FamilyLink', schema);
