// A tree every month: the drive, how many trees, the checkout answers to place each order with, and when the next
// one is due. Paid from the wallet by the hourly job, each month claimed by `lockUntil`. One running plan per person.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    userId: {type: String, required: true}, // indexed below: one running plan each
    email: String,
    slug: {type: String, required: true},
    trees: {type: Number, required: true, min: 1},
    intake: {type: Object, default: {}},
    active: {type: Boolean, default: true},
    nextAt: {type: Date, required: true, index: true},
    lockUntil: Date,
    failures: {type: Number, default: 0}, // wallet refusals in a row
    orders: {type: Number, default: 0}, // months paid
    lastOrderId: String,
  },
  {timestamps: true},
);
schema.index({userId: 1}, {unique: true, partialFilterExpression: {active: true}});

export const GreenPlan = mongoose.model('GreenPlan', schema);
