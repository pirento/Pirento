// One event a Bharat ID for Business customer asked to be told about, on its way to their webhook URL: tried at
// once, then again with a growing wait, six times at most.
import mongoose from 'mongoose';

export const WebhookDelivery = mongoose.model(
  'WebhookDelivery',
  new mongoose.Schema(
    {
      businessId: {type: String, required: true, index: true},
      event: {type: String, required: true},
      body: {type: String, required: true}, // the exact JSON sent, so the signature always matches it
      status: {type: String, enum: ['pending', 'sent', 'failed'], default: 'pending'},
      tries: {type: Number, default: 0},
      nextAt: {type: Date, default: Date.now},
      lockUntil: Date,
      lastCode: Number, // the HTTP status of the last try (0: no answer)
    },
    {timestamps: true},
  ).index({status: 1, nextAt: 1}),
);
