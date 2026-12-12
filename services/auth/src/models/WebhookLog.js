// Provider webhooks every service answered (Razorpay, RazorpayX, Digio, WhatsApp), kept 14 days for admin → System
// → Webhooks: what came, what the service answered, and a way to send it again. Rows naming a deleted person's
// email or mobile go on forget.
import mongoose from 'mongoose';

export const WebhookLog = mongoose.model(
  'WebhookLog',
  new mongoose.Schema(
    {
      service: String,
      path: String,
      status: Number,
      event: String,
      body: String,
      cut: Boolean,
      headers: {type: Object, default: {}},
      replay: String, // the row this one replayed, '' for a provider's own call
    },
    {timestamps: true},
  )
    .index({createdAt: 1}, {expireAfterSeconds: 14 * 86_400})
    .index({service: 1, createdAt: -1}),
);
