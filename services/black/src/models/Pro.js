// A professional who works for clients on Pirento Black: a CA, an advocate or a tax professional, checked by our
// team (from their registration certificate, sealed with BLACK_FILE_KEY) before they may. `held` is set while one of
// their daily bills is unpaid, and stops new charged work until it is paid.
import mongoose from 'mongoose';

export const Pro = mongoose.model(
  'BlackPro',
  new mongoose.Schema(
    {
      _id: String, // the userId
      kind: {type: String, enum: ['ca', 'advocate', 'tax'], required: true},
      name: {type: String, required: true},
      firm: String,
      regNo: {type: String, required: true},
      council: String, // an advocate's State Bar Council
      pan: {type: String, required: true},
      mobile: String,
      status: {type: String, enum: ['requested', 'approved', 'rejected', 'paused'], default: 'requested'},
      reason: String,
      // The registration or membership certificate; its sealed bytes leave only through the team's certificate route.
      certificate: {
        _id: false,
        name: String,
        type: {type: String},
        size: Number,
        at: Date,
        file: {type: {_id: false, iv: Buffer, tag: Buffer, data: Buffer, blobKey: String}, select: false},
      },

      held: {type: Boolean, default: false},
      decidedBy: String,
      decidedAt: Date,
    },
    {
      timestamps: true,
      toJSON: {
        transform: (_doc, out) => {
          if (out.certificate) delete out.certificate.file;
          return out;
        },
      },
    },
  ),
);
