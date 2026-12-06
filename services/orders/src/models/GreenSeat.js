// One person's seat at a planting day; unique per event and person.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    eventId: {type: String, required: true},
    userId: {type: String, required: true, index: true},
    name: String,
    phone: String, // so the team can reach them on the day
  },
  {timestamps: true},
);
schema.index({eventId: 1, userId: 1}, {unique: true});

export const GreenSeat = mongoose.model('GreenSeat', schema);
