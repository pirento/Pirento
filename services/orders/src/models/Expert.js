// What a customer is told about the staffer working their Legal order: name, title and registration. Shown only to
// that customer, never on a public page (Bar Council rules on lawyers advertising).
import mongoose from 'mongoose';

export const Expert = mongoose.model(
  'Expert',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true}, // the staff account
      name: {type: String, required: true},
      title: {
        type: String,
        enum: ['Advocate', 'Chartered Accountant', 'Company Secretary', 'Legal associate'],
        required: true,
      },
      qualification: {type: String, default: ''}, // e.g. LL.B., Allahabad University
      registration: {type: String, default: ''}, // Bar Council / ICAI / ICSI number
      years: {type: Number, default: 0},
    },
    {timestamps: true},
  ),
);

/** What the customer sees about one expert. */
export const expertView = (e) =>
  e && {name: e.name, title: e.title, qualification: e.qualification, registration: e.registration, years: e.years};
