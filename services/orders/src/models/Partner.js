// A Pirento One partner and their code.
import mongoose from 'mongoose';

// A Pirento One partner and the code they share. Orders placed after opening
// their link carry this code in `Order.ref`.
// Commission on their completed orders goes to their wallet at their plan's rate (lib/commission.js).
export const Partner = mongoose.model(
  'Partner',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true},
      code: {type: String, required: true, unique: true},
      // A paid plan bought from the wallet, with its rate fixed at purchase. None, or past `until`, means the free plan.
      plan: {_id: false, id: String, name: String, commissionPct: Number, rates: Object, until: Date},
      // For TDS: the PAN sealed with ORDERS_FILE_KEY, its last four and the name on it (shown only to finance).
      pan: {_id: false, sealed: Object, last4: String, name: String, at: Date},
      trained: {type: [{_id: false, product: String, at: Date}], default: []}, // product quizzes passed
      device: String, // deviceHash of the browser they joined from, to flag a client made on the same browser
      lastPurchase: String, // the wallet ref of the last purchase, so a retried purchase applies once
      // Taken off Pirento One by the team: no new clients, bookings, plans or commission, and the certificate says so.
      removed: {_id: false, at: Date, reason: String, by: String},
    },
    {timestamps: true},
  ),
);
