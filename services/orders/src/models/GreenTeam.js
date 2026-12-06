// A team that plants together (a company, a college, a school, a group): a join code, its owner, and whether its
// page is public. Members join with the code themselves; the page shows totals, never who planted what.
import mongoose from 'mongoose';

export const GreenTeam = mongoose.model(
  'GreenTeam',
  new mongoose.Schema(
    {
      name: {type: String, required: true},
      kind: {type: String, required: true},
      code: {type: String, required: true, unique: true},
      ownerId: {type: String, required: true, index: true},
      public: {type: Boolean, default: false},
    },
    {timestamps: true},
  ),
);
