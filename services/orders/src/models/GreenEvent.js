// A planting day people may join: the drive, when and where, and seats taken one at a time by a conditional update.
import mongoose from 'mongoose';

export const GreenEvent = mongoose.model(
  'GreenEvent',
  new mongoose.Schema(
    {
      slug: String, // the drive it plants for, if any
      title: {type: String, required: true},
      at: {type: Date, required: true, index: true},
      place: {type: String, required: true},
      lat: Number,
      lng: Number,
      notes: {type: String, default: ''}, // what to bring, where to meet
      seats: {type: Number, required: true, min: 1},
      taken: {type: Number, default: 0, min: 0},
      cancelled: {type: Boolean, default: false},
      by: String,
    },
    {timestamps: true},
  ),
);
