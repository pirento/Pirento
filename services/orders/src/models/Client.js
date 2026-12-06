// A Pirento One client: the customer stays with the member whose link they opened first, for LOCK_DAYS. Another
// member's link does not move them until it ends. One row per customer.
import mongoose from 'mongoose';

export const Client = mongoose.model(
  'Client',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true}, // the customer
      code: {type: String, required: true, index: true}, // the member's code
      partnerUserId: {type: String, required: true, index: true},
      via: {type: String, enum: ['link', 'order', 'booking'], required: true},
      since: {type: Date, required: true},
      until: {type: Date, required: true},
      sameDevice: Boolean, // linked from the browser the member joined from: worth a look
    },
    {timestamps: true},
  ),
);
