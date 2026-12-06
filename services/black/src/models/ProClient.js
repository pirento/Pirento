// A client a professional works for. Either an account the professional made (`made`: the client's books are kept
// under the key pc-<id>, see workspaceKey) or a person's own Pirento account they gave access to (`granted`: the books
// are the person's own, under their userId). Ending one stops the professional at once; the books stay.
import mongoose from 'mongoose';

export const ProClient = mongoose.model(
  'BlackProClient',
  new mongoose.Schema(
    {
      proId: {type: String, required: true, index: true},
      owner: {type: String, required: true}, // whose books: pc-<id> or a userId
      via: {type: String, enum: ['made', 'granted'], required: true},
      name: {type: String, required: true},
      type: String, // CLIENT_TYPES
      pan: String,
      gstin: String,
      born: String, // date of birth or incorporation, YYYY-MM-DD
      address: String,
      state: String,
      contact: String, // the person to speak to at a business
      email: String,
      mobile: String,
      gstFrequency: String, // GST_FREQUENCY
      audit: Boolean, // accounts audited: the income tax return is due 31 October
      services: [String], // CLIENT_SERVICES the professional gives this client
      notes: String, // the professional's own
      status: {type: String, enum: ['active', 'ended'], default: 'active'},
    },
    {timestamps: true},
  ).index({proId: 1, owner: 1}, {unique: true}),
);
