// An intern's saved search: told (bell, email, WhatsApp) when an opening that fits opens. Up to three each.
import mongoose from 'mongoose';

export const JobAlert = mongoose.model(
  'JobAlert',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      track: {type: String, default: ''},
      mode: {type: String, enum: ['', 'remote', 'onsite', 'hybrid'], default: ''},
      kind: {type: String, enum: ['', 'internship', 'job'], default: ''},
      keyword: {type: String, default: '', maxlength: 60},
    },
    {timestamps: true},
  ),
);
