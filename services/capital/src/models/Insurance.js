// A person's credit insurance policy, uploaded by them and checked by the team. Needed for big amounts.
import mongoose from 'mongoose';

export const Insurance = mongoose.model(
  'Insurance',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      insurer: {type: String, required: true},
      policyNo: {type: String, required: true},
      cover: {type: Number, required: true}, // paise
      expiresOn: {type: Date, required: true},
      file: {
        _id: false,
        name: String,
        mimeType: String,
        size: Number,
        iv: Buffer,
        tag: Buffer,
        data: Buffer,
        blobKey: String,
      },
      status: {type: String, enum: ['submitted', 'verified', 'rejected'], default: 'submitted', index: true},
      reason: {type: String, default: ''},
    },
    {timestamps: true},
  ),
);

/** Verified and not expired. */
export const insured = (userId, now = new Date()) =>
  Insurance.exists({userId, status: 'verified', expiresOn: {$gt: now}}).then(Boolean);
