// The audit trail: one row per staff action in any service (role changes,
// order moves, ID decisions, ticket replies). Written only by lib/audit.js, never edited: each row is numbered
// and carries the hash of the one before it.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    actorId: {type: String, required: true, index: true},
    actorEmail: {type: String, required: true},
    action: {type: String, required: true, maxlength: 60},
    target: {type: String, required: true, maxlength: 80},
    detail: {type: String, default: '', maxlength: 300},
    seq: {type: Number, unique: true, sparse: true}, // rows from before the chain have none
    prev: String,
    hash: String,
  },
  {timestamps: {createdAt: true, updatedAt: false}},
);

export const AuditLog = mongoose.model('AuditLog', schema);
