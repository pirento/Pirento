// An account: customer or staff, how they sign in, and which products a staffer works on.
// The roles and what each may work: STAFF_ROLES and ACCESS in @pirento/shared (account/roles.js).
import mongoose from 'mongoose';
import {ROLES} from '@pirento/shared';

export {ROLES};

// One account for the whole ecosystem. Every other service refers to it by _id.
export const User = mongoose.model(
  'User',
  new mongoose.Schema(
    {
      email: {type: String, required: true, unique: true, lowercase: true, trim: true},
      name: {type: String, default: '', maxlength: 80},
      role: {type: String, enum: ROLES, default: 'customer'},
      // A suspended account cannot sign in or refresh; set by a superadmin.
      suspended: {type: Boolean, default: false},
      // Operations staff limited to these product slugs; empty means all products.
      products: {type: [String], default: []},
      // Staff sign in at /admin/login with an issued staff ID and a password (scrypt hash, never sent out).
      staffId: {type: String, unique: true, sparse: true, lowercase: true, trim: true},
      passwordHash: {type: String, select: false},
      // Set the first time someone signs in with Google, so a later email change does not lose the link.
      googleId: {type: String, unique: true, sparse: true},
      // Customers: a verified mobile (+91…), a user ID of their choice (or their email), and when they accepted the terms.
      phone: {type: String, unique: true, sparse: true},
      username: {type: String, unique: true, sparse: true, lowercase: true, trim: true},
      // Who invoices are made out to, when it is not just the account's name: a business, its GSTIN, its address.
      billing: {name: String, gstin: String, address: String, state: String},
      // Which channels the person wants notices on, and products they muted. WhatsApp needs their opt-in.
      noticePrefs: {
        email: {type: Boolean, default: true},
        sms: {type: Boolean, default: true},
        whatsapp: {type: Boolean, default: false},
        whatsappAt: Date, // when they opted in (Meta asks businesses to keep it)
        muted: {type: [String], default: []},
      },
      // Short hashes of the browsers that signed in (the last 10), so a sign-in from a new one is told to the person.
      devices: {type: [String], default: [], select: false},
      // The last 20 sign-ins (when and which browser), for Account → Security.
      signIns: {type: [{_id: false, at: Date, device: String}], default: [], select: false},
      // The team's own notes and tags on the account (admin → users): never shown in the person's own views,
      // but in their data download, and cleared when the account is deleted.
      staffNotes: {type: [{text: String, by: String, at: Date}], default: [], select: false},
      tags: {type: [String], default: [], select: false},
      termsAcceptedAt: Date,
      termsVersion: String,
    },
    {
      timestamps: true,
      // Belt and braces: even a document loaded with +passwordHash never serialises it.
      toJSON: {
        transform: (_doc, ret) => {
          // Only whether a password exists goes out (meaningful where the hash was loaded, as /me does).
          ret.hasPassword = Boolean(ret.passwordHash);
          delete ret.passwordHash;
          return ret;
        },
      },
    },
  ),
);
