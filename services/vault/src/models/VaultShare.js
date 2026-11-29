// A record or document the owner lets a family member read now (no release needed), by their Bharat ID. Passwords
// are never shared this way.
import mongoose from 'mongoose';

export const VaultShare = mongoose.model(
  'VaultShare',
  new mongoose.Schema(
    {
      ownerId: {type: String, required: true, index: true},
      ownerName: String,
      viewerId: {type: String, required: true, index: true},
      viewerName: String,
      type: {type: String, enum: ['records', 'files'], required: true},
      itemId: {type: String, required: true},
      title: String,
    },
    {timestamps: true},
  ).index({ownerId: 1, viewerId: 1, itemId: 1}, {unique: true}),
);
