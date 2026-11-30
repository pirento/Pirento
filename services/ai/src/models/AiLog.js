// One piece of work Pirento AI did: a chat answer (website or WhatsApp) or a one-shot job, how it ended and how long
// it took, so the team sees where it struggles and the learning run has evidence. Chat rows keep the question and
// the start of the answer (personal data: removed with the account, and after 180 days); job rows keep no content.
import mongoose from 'mongoose';

export const AiLog = mongoose.model(
  'AiLog',
  new mongoose.Schema(
    {
      kind: {type: String, required: true}, // 'chat', 'whatsapp' or a job kind
      userId: {type: String, index: true},
      outcome: {type: String, enum: ['ok', 'refusal', 'empty', 'error', 'cut'], required: true},
      ms: Number,
      tokensIn: Number,
      tokensOut: Number,
      model: String, // which Claude model answered (the cost estimate)
      batch: Boolean, // sent through the Message Batches API (half price)
      tools: [String], // tools it called (my_account, open_support_ticket…)
      question: {type: String, maxlength: 1000},
      answer: {type: String, maxlength: 1500},
      error: {type: String, maxlength: 200},
    },
    {timestamps: true},
  )
    .index({kind: 1, createdAt: -1})
    .index({createdAt: 1}, {expireAfterSeconds: 180 * 86_400}),
);
