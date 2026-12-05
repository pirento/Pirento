// What the team writes about a Green drive beyond its catalogue entry: the planting partner, a line about the work,
// and an outside audit (who, when and the report's link). Nothing here until the team writes it.
import mongoose from 'mongoose';

export const GreenDrive = mongoose.model(
  'GreenDrive',
  new mongoose.Schema(
    {
      _id: String, // the drive's catalogue slug
      partner: {type: String, default: ''},
      about: {type: String, default: ''},
      audit: {_id: false, by: String, on: String, url: String}, // an outside survival audit, once there is one
    },
    {timestamps: true},
  ),
);
