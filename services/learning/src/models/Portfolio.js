// An intern's public page (/intern/u/:handle): a headline, skills, projects, and their certificates and approved
// paid work drawn live. Off until they switch it on.
import mongoose from 'mongoose';

export const Portfolio = mongoose.model(
  'Portfolio',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, unique: true},
      handle: {type: String, required: true, unique: true},
      public: {type: Boolean, default: false},
      fullName: {type: String, required: true, maxlength: 80},
      headline: {type: String, default: '', maxlength: 120},
      about: {type: String, default: '', maxlength: 1500},
      skills: [{type: String, maxlength: 40}],
      projects: [{_id: false, title: String, link: String, about: String}],
    },
    {timestamps: true},
  ),
);
