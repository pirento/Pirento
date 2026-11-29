// The people in a vault owner's plan beyond their Bharat ID nominee: more nominees (each may stand in as another's
// backup) and trusted contacts, who are asked whether the owner is well when reminders go unanswered. The mobile is
// sealed; only its last four digits are plain, for lists.
import mongoose from 'mongoose';
import {PERSON_RELATIONS, PERSON_ROLES} from '@pirento/shared';

export const Person = mongoose.model(
  'Person',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      role: {type: String, enum: PERSON_ROLES, required: true},
      name: {type: String, required: true, maxlength: 80},
      relation: {type: String, enum: PERSON_RELATIONS, required: true},
      mobile: {iv: Buffer, tag: Buffer, data: Buffer}, // sealed
      last4: String,
      backupFor: String, // a nominee's id (or 'bharat-id') whose items this nominee takes if they cannot
      informedAt: Date, // when they were told they are named, if the owner chose to tell them
      vouchHash: String, // SHA-256 of the "they are well" link sent to a trusted contact
      vouchedAt: Date,
    },
    {timestamps: true},
  ).index({vouchHash: 1}, {sparse: true}),
);
