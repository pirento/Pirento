// Something Pirento AI learned: a note (a fact or a rule for answers) or an example (a good answer to a kind of
// request). Lessons come from the daily learning run (what went wrong, what people rated down), from the team's
// corrections of AI drafts, or from staff. Only approved lessons reach the AI: chat lessons join the knowledge block,
// job lessons the job's own notes. Nothing here changes the model itself.
import mongoose from 'mongoose';
import {forgetOnWrite} from '@pirento/shared/server';

const schema = new mongoose.Schema(
  {
    scope: {type: String, required: true}, // 'chat' (website and WhatsApp answers) or a job kind, e.g. 'ticketReply'
    type: {type: String, enum: ['note', 'example'], required: true},
    title: {type: String, required: true, maxlength: 160},
    text: {type: String, maxlength: 4000}, // the note, or what the example teaches
    input: {type: String, maxlength: 3000}, // an example's request
    output: {type: String, maxlength: 3000}, // an example's good answer
    why: {type: String, maxlength: 600}, // the evidence: what went wrong, or what the team changed
    source: {type: String, enum: ['learning', 'correction', 'staff'], required: true},
    status: {type: String, enum: ['proposed', 'approved', 'rejected', 'retired'], default: 'proposed'},
    by: String,
    userId: String, // a correction's customer: their words go when the account is deleted
    decidedBy: String,
    decidedAt: Date,
  },
  {timestamps: true},
).index({status: 1, scope: 1});
// Approved lessons are read into prompts from a cache; any change refreshes it.
forgetOnWrite(schema, 'ai:lessons', 'ai:knowledge');
export const Lesson = mongoose.model('Lesson', schema);
