// An Aadhaar OTP check opened for one approval (an entry, a P2P offer): which Digio request belongs to which
// approval, so a check passed for one thing never approves another. Gone after use or 15 minutes.
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: {type: String, required: true},
  ref: {type: String, required: true}, // what it approves: entry-<id>, p2p-<id>
  provider: {type: String, required: true},
  requestId: {type: String, required: true},
  expiresAt: {type: Date, required: true, expires: 0},
});
schema.index({userId: 1, ref: 1}, {unique: true});

export const AadhaarCheck = mongoose.model('AadhaarCheck', schema);
