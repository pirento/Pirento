// A question someone asked under a lesson, answered by Pirento AI from the lesson's own text, or by the team.
// Every signed-in learner sees the answered ones, with the asker's short name only.
import mongoose from 'mongoose';

export const LessonQuestion = mongoose.model(
  'LessonQuestion',
  new mongoose.Schema(
    {
      lessonId: {type: String, required: true, index: true},
      userId: {type: String, required: true, index: true},
      name: String, // short name, shown with it
      text: {type: String, required: true, maxlength: 1000},
      answer: {type: String, default: '', maxlength: 3000},
      answeredBy: {type: String, enum: ['', 'ai', 'team'], default: ''},
      hidden: {type: Boolean, default: false},
    },
    {timestamps: true},
  ).index({answeredBy: 1, createdAt: 1}),
);
