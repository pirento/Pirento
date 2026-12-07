// The team's side of Pirento Intern's growth: mentors and their check-ins with interns, colleges asking to follow
// their students, and lesson questions Pirento AI left for a person.
import crypto from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {ACCESS, audit, conflict, isId, notFound, requireAuth, requireRole, validate} from '@pirento/shared/server';
import {httpUrl} from '../lib/urls.js';
import {checkInNotes, checkInSet, lessonAnswered, reviewed} from '../lib/notices.js';
import {CheckIn} from '../models/CheckIn.js';
import {College} from '../models/College.js';
import {Enrolment} from '../models/Enrolment.js';
import {Lesson} from '../models/Lesson.js';
import {LessonQuestion} from '../models/LessonQuestion.js';

export const growthStaffRoutes = Router();
const staff = Router();
staff.use(requireAuth, requireRole(...ACCESS.mentoring));
growthStaffRoutes.use('/staff/intern', staff);
// Colleges are the Intern desk's (ACCESS.openings); mentors take interns, plan check-ins and answer lesson questions.
staff.use('/colleges', requireRole(...ACCESS.openings));

const enrolmentOf = async (id) => {
  const e = isId(id) && (await Enrolment.findById(id));
  if (!e) throw notFound('Enrolment not found');
  return e;
};

/** Takes (or gives back) an intern as their mentor. */
staff.put('/enrolments/:id/mentor', validate(z.object({mine: z.boolean()})), async (req, res) => {
  const e = await enrolmentOf(req.params.id);
  const me = {id: req.user.sub, name: req.user.email.split('@')[0], email: req.user.email};
  const done = req.body.mine
    ? await Enrolment.findOneAndUpdate(
        {_id: e._id, $or: [{'mentor.id': {$exists: false}}, {'mentor.id': me.id}]},
        {$set: {mentor: me}},
        {new: true},
      )
    : await Enrolment.findOneAndUpdate({_id: e._id, 'mentor.id': me.id}, {$unset: {mentor: 1}}, {new: true});
  if (!done) throw conflict('TAKEN', 'Another mentor has this intern');
  audit(req, req.body.mine ? 'intern.mentor' : 'intern.mentor.off', e.email);
  res.json({data: done});
});

/** Each mentor's load: running interns, check-ins ahead, and the last 30 days' done and missed; and who has none. */
staff.get('/mentors', async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const now = new Date();
  const [interns, checks, unmentored] = await Promise.all([
    Enrolment.aggregate([
      {$match: {status: 'active', 'mentor.id': {$exists: true}}},
      {$group: {_id: '$mentor.id', email: {$first: '$mentor.email'}, interns: {$sum: 1}}},
    ]),
    CheckIn.aggregate([
      {$match: {$or: [{at: {$gte: since}}, {status: 'planned'}]}},
      {
        $group: {
          _id: '$mentorId',
          ahead: {$sum: {$cond: [{$and: [{$eq: ['$status', 'planned']}, {$gte: ['$at', now]}]}, 1, 0]}},
          done: {$sum: {$cond: [{$eq: ['$status', 'done']}, 1, 0]}},
          missed: {$sum: {$cond: [{$eq: ['$status', 'missed']}, 1, 0]}},
        },
      },
    ]),
    Enrolment.countDocuments({status: 'active', 'mentor.id': {$exists: false}}),
  ]);
  const of = Object.fromEntries(checks.map((c) => [c._id, c]));
  res.json({
    data: {
      unmentored,
      mentors: interns
        .map((m) => ({
          email: m.email,
          interns: m.interns,
          ahead: of[m._id]?.ahead ?? 0,
          done: of[m._id]?.done ?? 0,
          missed: of[m._id]?.missed ?? 0,
        }))
        .sort((a, b) => b.interns - a.interns),
    },
  });
});

staff.get('/enrolments/:id/checkins', async (req, res) => {
  const e = await enrolmentOf(req.params.id);
  if (req.user.role === 'mentor' && e.mentor?.id !== req.user.sub) throw notFound('Enrolment not found');
  res.json({
    data: await CheckIn.find({enrolmentId: String(e._id)})
      .sort({at: -1})
      .lean(),
  });
});

staff.post(
  '/enrolments/:id/checkins',
  validate(z.object({at: z.coerce.date(), link: z.string().trim().max(300).default('')})),
  async (req, res) => {
    const e = await enrolmentOf(req.params.id);
    if (e.mentor?.id !== req.user.sub) throw conflict('NOT_MENTOR', 'Take this intern as their mentor first');
    if (req.body.link && !httpUrl(req.body.link)) throw conflict('BAD_LINK', 'Use an http(s) call link');
    const c = await CheckIn.create({
      enrolmentId: String(e._id),
      userId: e.userId,
      mentorId: req.user.sub,
      mentorName: e.mentor.name,
      ...req.body,
    });
    checkInSet(c);
    res.status(201).json({data: c});
  },
);

staff.patch(
  '/checkins/:id',
  validate(z.object({status: z.enum(['planned', 'done', 'missed']), notes: z.string().trim().max(2000).default('')})),
  async (req, res) => {
    const c =
      isId(req.params.id) &&
      (await CheckIn.findOneAndUpdate({_id: req.params.id, mentorId: req.user.sub}, {$set: req.body}, {new: true}));
    if (!c) throw notFound('Check-in not found, or not yours');
    if (req.body.status === 'done' && req.body.notes) checkInNotes(c);
    res.json({data: c});
  },
);

// ── Colleges ──

staff.get('/colleges', async (_req, res) => {
  res.json({data: await College.find().sort({createdAt: -1}).limit(200).lean()});
});

/** Approve (a join code is made), reject, suspend or restore; each from the status it was read in. */
const COLLEGE_MOVES = {
  approve: [['requested'], 'approved'],
  reject: [['requested'], 'rejected'],
  suspend: [['approved'], 'suspended'],
  restore: [['suspended'], 'approved'],
};

staff.patch(
  '/colleges/:id',
  validate(z.object({action: z.enum(Object.keys(COLLEGE_MOVES)), note: z.string().trim().max(500).default('')})),
  async (req, res) => {
    const [from, to] = COLLEGE_MOVES[req.body.action];
    const code = `C${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const c =
      isId(req.params.id) &&
      (await College.findOneAndUpdate(
        {_id: req.params.id, status: {$in: from}},
        // The code is made once, on the first approval; a missing field stays missing (the unique index is sparse).
        [{$set: {status: to, note: req.body.note, code: to === 'approved' ? {$ifNull: ['$code', code]} : '$code'}}],
        {new: true},
      ));
    if (!c) throw conflict('CHANGED', 'This college was already decided');
    reviewed(`college-${c._id}`);
    audit(req, `college.${req.body.action}`, c.name);
    res.json({data: c});
  },
);

// ── Lesson questions Pirento AI left for a person ──

staff.get('/lesson-questions', async (_req, res) => {
  const qs = await LessonQuestion.find({answeredBy: '', hidden: false}).sort({createdAt: 1}).limit(100).lean();
  const lessons = await Lesson.find({_id: {$in: qs.map((q) => q.lessonId)}}, {title: 1}).lean();
  const title = (id) => lessons.find((l) => String(l._id) === id)?.title ?? '';
  res.json({data: qs.map(({userId: _u, ...q}) => ({...q, lessonTitle: title(q.lessonId)}))});
});

staff.patch(
  '/lesson-questions/:id',
  validate(z.object({answer: z.string().trim().max(3000).default(''), hidden: z.boolean().default(false)})),
  async (req, res) => {
    const q =
      isId(req.params.id) &&
      (await LessonQuestion.findByIdAndUpdate(
        req.params.id,
        {$set: {hidden: req.body.hidden, ...(req.body.answer && {answer: req.body.answer, answeredBy: 'team'})}},
        {new: true},
      ));
    if (!q) throw notFound('Question not found');
    reviewed(`lesson-q-${q._id}`);
    if (req.body.answer) {
      const lesson = await Lesson.findById(q.lessonId, {title: 1}).lean();
      lessonAnswered(q, lesson?.title ?? 'Lesson');
    }
    res.json({data: q});
  },
);
