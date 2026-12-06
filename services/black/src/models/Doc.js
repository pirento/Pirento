// A document a person makes in Pirento Black: their answers, the questions Pirento AI asked, the latest draft, and
// once paid the code, the e-stamp, the Digio signing and the finished PDF (sealed with BLACK_FILE_KEY).
import mongoose from 'mongoose';

const file = {_id: false, iv: Buffer, tag: Buffer, data: Buffer, blobKey: String};

export const Doc = mongoose.model(
  'BlackDoc',
  new mongoose.Schema(
    {
      no: {type: Number, required: true, unique: true},
      userId: {type: String, required: true, index: true}, // whose books: a person, or a client account pc-<id>
      by: String, // the professional who made it for a client: they are told, and they pay
      template: {type: String, required: true},
      title: {type: String, required: true},
      answers: {type: Object, default: {}},
      // Questions beyond the template's own, from Pirento AI: [{id, label, long}]
      extra: [{_id: false, id: String, label: String, long: Boolean}],
      draft: {_id: false, title: String, paragraphs: [String], missing: [String]},
      aiCalls: {type: Number, default: 0}, // capped per document (DOC_AI_CALLS), taken by a conditional update
      status: {
        type: String,
        enum: ['draft', 'paying', 'signing', 'ready', 'failed'],
        default: 'draft',
        index: true,
      },
      price: Number, // paise, the document (invoiced)
      stamp: {_id: false, state: String, value: Number, tag: String, price: Number}, // the e-stamp (duty, not invoiced)
      code: {type: String, unique: true, sparse: true},
      signers: [{_id: false, role: String, name: String, mobile: String}],
      digio: {_id: false, docId: String, status: String},
      file,
      sha256: String,
      reason: String, // why it failed
      paidAt: Date,
      tries: {type: Number, default: 0}, // tries to pay; each one moves money under its own refs
      readyAt: Date,
      checkAt: {type: Date, index: true}, // when the hourly job asks Digio next
    },
    {timestamps: true},
  ),
);
