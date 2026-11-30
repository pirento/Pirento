// The team's eval set for Pirento AI's jobs: real-looking inputs (never a customer's personal data) with a rubric of
// what a good answer must do, and each run's results, so a changed prompt, model or lesson can be checked first.
import mongoose from 'mongoose';

export const EvalCase = mongoose.model(
  'EvalCase',
  new mongoose.Schema(
    {
      kind: {type: String, required: true, index: true}, // a job kind (lib/jobs.js)
      title: {type: String, required: true, maxlength: 120},
      input: {type: Object, required: true},
      rubric: {type: String, required: true, maxlength: 2000},
      createdBy: String,
    },
    {timestamps: true},
  ),
);

export const EvalRun = mongoose.model(
  'EvalRun',
  new mongoose.Schema(
    {
      kind: {type: String, required: true, index: true},
      model: String,
      by: String,
      results: [{_id: false, caseId: String, title: String, pass: Boolean, score: Number, why: String}],
      passed: Number,
      total: Number,
    },
    {timestamps: true},
  ),
);
