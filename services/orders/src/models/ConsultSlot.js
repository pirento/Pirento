// A time an expert is free for a consultation call: made by the team, booked by a customer's paid consultation order.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    start: {type: Date, required: true, index: true},
    minutes: {type: Number, default: 30},
    staffId: {type: String, required: true},
    staffEmail: {type: String, required: true},
    link: {type: String, required: true}, // the Meet or Zoom link for the call
    orderId: {type: String, default: null}, // the booked consultation; null while free (unique index below)
    orderNo: Number,
    userId: String, // the customer who booked it
  },
  {timestamps: true},
);
// One booking per order.
schema.index({orderId: 1}, {unique: true, partialFilterExpression: {orderId: {$type: 'string'}}});

export const ConsultSlot = mongoose.model('ConsultSlot', schema);
