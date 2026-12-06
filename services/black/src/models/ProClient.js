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
      pan: String,
      gstin: String,
      email: String,
      mobile: String,
      status: {type: String, enum: ['active', 'ended'], default: 'active'},
    },
    {timestamps: true},
  ).index({proId: 1, owner: 1}, {unique: true}),
);
