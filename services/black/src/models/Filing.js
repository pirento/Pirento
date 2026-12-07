// One return filed from Pirento Black: an income tax return through the ERI or a GSTR-1 / GSTR-3B through the GSP.
// consent (the taxpayer's OTP) → ready → paying → submitted (waiting for the verification OTP) → filed; or failed.
// A return filed elsewhere is marked filed at once (`outside`), with its acknowledgement if given.
// One open filing per books, kind and period (a partial unique index), so a return is never filed twice from here.
import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    owner: {type: String, required: true, index: true}, // whose books (req.owner)
    userId: {type: String, required: true}, // who did it and pays (a professional for a client)
    by: String, // the professional, when working for a client
    kind: {type: String, enum: ['itr', 'gstr1', 'gstr3b'], required: true},
    period: {type: String, required: true}, // the financial year '26-27' or the month '2026-11'
    idNo: {type: String, required: true}, // PAN or GSTIN; '—' for a return filed outside Pirento
    outside: Boolean, // filed on the portal or elsewhere and marked here, so trackers count it
    dob: String, // for the ITR's Aadhaar e-verification and the ERI's add-client
    pan: String, // the GSP's EVC is sent to the signatory of this PAN
    status: {type: String, enum: ['consent', 'ready', 'paying', 'submitted', 'filed', 'failed'], default: 'consent'},
    open: {type: Boolean, default: true},
    txnId: String,
    token: String, // the GSP session token, sealed
    tokenUntil: Date,
    returnToken: String, // the ERI's id of the submitted return
    prefill: {type: Object}, // what the department already knows (paise), for the person to check
    form: String, // ITR-1 … ITR-4
    regime: String,
    summary: {type: Object}, // totals filed: never the whole return
    price: Number,
    charged: Boolean,
    tries: {type: Number, default: 0}, // tries to submit; each one moves money under its own refs
    ack: String, // the ITR acknowledgement number or the GST ARN
    reason: String,
    filedAt: Date,
  },
  {timestamps: true},
);

schema.index({owner: 1, kind: 1, period: 1}, {unique: true, partialFilterExpression: {open: true}});

export const Filing = mongoose.models.Filing ?? mongoose.model('Filing', schema);
