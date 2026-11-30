// A college on Pirento Intern: its placement officer asks to join (signed in), and once staff approve it gets a
// code its students enter to share their progress. It sees only students who joined: exams passed, certificates,
// the programme and how their applications stand. Never their answers, resumes or wallets.
import {Router} from 'express';
import {z} from 'zod';
import {conflict, notFound, requireAuth, validate} from '@pirento/shared/server';
import {httpUrl} from '../lib/urls.js';
import {collegeToReview} from '../lib/notices.js';
import {Application} from '../models/Application.js';
import {Certificate} from '../models/Certificate.js';
import {College, CollegeMember} from '../models/College.js';
import {Enrolment} from '../models/Enrolment.js';

export const collegeRoutes = Router();
collegeRoutes.use('/colleges', requireAuth);

collegeRoutes.get('/colleges/me', async (req, res) => {
  res.json({data: await College.findOne({userId: req.user.sub}).lean()});
});

collegeRoutes.post(
  '/colleges',
  validate(
    z.object({
      name: z.string().trim().min(3).max(120),
      city: z.string().trim().min(2).max(60),
      website: z.string().trim().max(300).default(''),
      contactName: z.string().trim().min(2).max(80),
      phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile'),
    }),
  ),
  async (req, res) => {
    if (req.body.website && !httpUrl(req.body.website)) throw conflict('BAD_LINK', 'Use an http(s) website');
    try {
      const c = await College.create({...req.body, userId: req.user.sub, email: req.user.email});
      collegeToReview(c);
      res.status(201).json({data: c});
    } catch (err) {
      if (err.code === 11000) throw conflict('ASKED', 'This account already asked for a college');
      throw err;
    }
  },
);

/** The students who joined, with their progress. */
collegeRoutes.get('/colleges/me/students', async (req, res) => {
  const c = await College.findOne({userId: req.user.sub, status: 'approved'}).lean();
  if (!c) throw notFound('Your college is not approved yet');
  const members = await CollegeMember.find({collegeId: String(c._id)})
    .sort({createdAt: -1})
    .limit(1000)
    .lean();
  const ids = members.map((m) => m.userId);
  const [certs, enrolments, apps] = await Promise.all([
    Certificate.find({userId: {$in: ids}}, {userId: 1, kind: 1, title: 1, track: 1, code: 1}).lean(),
    Enrolment.find(
      {userId: {$in: ids}},
      {userId: 1, status: 1, months: 1, 'profile.fullName': 1, 'score.grade': 1},
    ).lean(),
    Application.aggregate([
      {$match: {userId: {$in: ids}}},
      {$group: {_id: {u: '$userId', s: '$status'}, n: {$sum: 1}}},
    ]),
  ]);
  res.json({
    data: members.map((m) => {
      const e = enrolments.filter((x) => x.userId === m.userId).at(-1);
      return {
        email: m.email,
        rollNo: m.rollNo,
        name: e?.profile?.fullName ?? '',
        joinedAt: m.createdAt,
        programme: e ? {status: e.status, months: e.months, grade: e.score?.grade ?? null} : null,
        certificates: certs.filter((x) => x.userId === m.userId).map((x) => ({kind: x.kind ?? 'exam', code: x.code})),
        applications: Object.fromEntries(apps.filter((a) => a._id.u === m.userId).map((a) => [a._id.s, a.n])),
      };
    }),
  });
});
