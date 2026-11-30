// Pirento AI's weekly note, for those who switch it on (AI → Settings): their week across Pirento, every Sunday.
// WeekRun claims one week across every copy of the service; BatchRun is a Message Batch on its way.
import mongoose from 'mongoose';

export const Weekly = mongoose.model(
  'Weekly',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true},
      on: {type: Boolean, default: false},
      language: {type: String, enum: ['English', 'Hindi', 'Hinglish'], default: 'English'},
    },
    {timestamps: true},
  ),
);

export const WeekRun = mongoose.model('WeekRun', new mongoose.Schema({_id: String}, {timestamps: true}));

export const BatchRun = mongoose.model(
  'BatchRun',
  new mongoose.Schema(
    {
      batchId: {type: String, required: true, unique: true},
      kind: {type: String, required: true},
      week: String,
      count: Number,
      status: {type: String, enum: ['running', 'done'], default: 'running', index: true},
      lockUntil: Date,
      doneAt: Date,
    },
    {timestamps: true},
  ),
);
