// The intern's growth: points, streak and badges, the track leaderboard, the public portfolio, job alerts, the referral code, joining a college, questions under lessons, the
// mentor's check-ins and being shown to companies (the talent pool).
import crypto from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {handleProblem, shortName, standingOf} from '@pirento/shared';
import {badInput, cached, conflict, indiaDay, isId, notFound, requireAuth, validate} from '@pirento/shared/server';
import {httpUrl} from '../lib/urls.js';
import {ask} from '../lib/ai.js';
import {countsFor, standingFor} from '../lib/standing.js';
import {publicCertificate} from '../lib/certificate.js';
import {lessonAnswered, questionToAnswer} from '../lib/notices.js';
import {Certificate} from '../models/Certificate.js';
import {CheckIn} from '../models/CheckIn.js';
import {College, CollegeMember} from '../models/College.js';
import {Enrolment} from '../models/Enrolment.js';
import {JobAlert} from '../models/JobAlert.js';
import {Lesson} from '../models/Lesson.js';
import {LessonQuestion} from '../models/LessonQuestion.js';
import {Portfolio} from '../models/Portfolio.js';
import {Program} from '../models/Program.js';
import {RefCode, Referral} from '../models/Referral.js';
import {takeQuota} from '../models/Quota.js';
import {Work} from '../models/Work.js';

export const growthRoutes = Router();

// ── Public: a portfolio someone switched on ──

growthRoutes.get('/u/:handle', async (req, res) => {
  const p = await Portfolio.findOne({handle: String(req.params.handle).toLowerCase(), public: true}).lean();
  if (!p) throw notFound('No public portfolio with this name');
  const [certs, work] = await Promise.all([
    Certificate.find({userId: p.userId}).sort({issuedAt: -1}).lean(),
    Work.find({'assignee.userId': p.userId, status: 'approved'}, {title: 1, source: 1, updatedAt: 1}).lean(),
  ]);
  res.json({
    data: {
      handle: p.handle,
      name: p.fullName,
      headline: p.headline,
      about: p.about,
      skills: p.skills,
      projects: p.projects,
      certificates: certs.map(publicCertificate),
      // Paid work for Pirento: what and for whom, never the pay.
      work: work.map((w) => ({title: w.title, source: w.source, at: w.updatedAt})),
    },
  });
});

// Everything below is the signed-in person's own.
const me = Router();
me.use(
  [
    '/me/standing',
    '/leaderboard',
    '/me/portfolio',
    '/alerts',
    '/me/referral',
    '/me/college',
    '/me/mentor',
    '/me/talent',
    '/lesson-questions',
  ],
  requireAuth,
);
growthRoutes.use(me);

me.get('/me/standing', async (req, res) => {
  res.json({data: await standingFor(req.user.sub)});
});

/** The running programme's interns on one track, by points; short names only. Recounted every 10 minutes. */
me.get('/leaderboard', async (req, res) => {
  const track = String(req.query.track ?? '').slice(0, 40);
  const board = await cached(`learning:board:${track}`, 600, async () => {
    const people = await Enrolment.find(
      {status: 'active', ...(track && {'profile.track': track})},
      {userId: 1, 'profile.fullName': 1},
    )
      .limit(300)
      .lean();
    const counts = await countsFor(people.map((p) => p.userId));
    return people
      .map((p) => ({userId: p.userId, name: shortName(p.profile?.fullName), ...standingOf(counts.get(p.userId))}))
      .sort((a, b) => b.points - a.points)
      .slice(0, 50)
      .map((r, i) => ({...r, rank: i + 1}));
  });
  res.json({
    data: board.map(({userId, ...r}) => ({...r, me: userId === req.user.sub, badges: r.badges.length})),
  });
});

// ── Portfolio ──

const portfolioBody = z.object({
  handle: z.string().trim().toLowerCase().max(30),
  public: z.boolean(),
  fullName: z.string().trim().min(2).max(80),
  headline: z.string().trim().max(120).default(''),
  about: z.string().trim().max(1500).default(''),
  skills: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  projects: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(80),
        link: z.string().trim().max(300),
        about: z.string().trim().max(300).default(''),
      }),
    )
    .max(8)
    .default([]),
});

me.get('/me/portfolio', async (req, res) => {
  res.json({data: await Portfolio.findOne({userId: req.user.sub}).lean()});
});

me.put('/me/portfolio', validate(portfolioBody), async (req, res) => {
  const problem = handleProblem(req.body.handle);
  if (problem) throw badInput(problem);
  for (const p of req.body.projects) {
    if (p.link && !httpUrl(p.link)) throw badInput(`${p.title}: use an http(s) link`);
  }
  try {
    const saved = await Portfolio.findOneAndUpdate(
      {userId: req.user.sub},
      {$set: req.body},
      {upsert: true, new: true, setDefaultsOnInsert: true},
    );
    res.json({data: saved});
  } catch (err) {
    if (err.code === 11000) throw conflict('HANDLE_TAKEN', 'Someone already has this name; pick another');
    throw err;
  }
});

// ── Job alerts ──

const alertBody = z.object({
  track: z.string().trim().max(40).default(''),
  mode: z.enum(['', 'remote', 'onsite', 'hybrid']).default(''),
  kind: z.enum(['', 'internship', 'job']).default(''),
  keyword: z.string().trim().max(60).default(''),
});

me.get('/alerts', async (req, res) => {
  res.json({data: await JobAlert.find({userId: req.user.sub}).sort({createdAt: 1}).lean()});
});

me.post('/alerts', validate(alertBody), async (req, res) => {
  if (!Object.values(req.body).some(Boolean)) throw badInput('Choose at least one thing to match');
  // shortcut: count then create may let a double click save a fourth; harmless, it is only a saved search.
  if ((await JobAlert.countDocuments({userId: req.user.sub})) >= 3) throw badInput('Up to 3 job alerts');
  res.status(201).json({data: await JobAlert.create({...req.body, userId: req.user.sub})});
});

me.delete('/alerts/:id', async (req, res) => {
  const r = isId(req.params.id) && (await JobAlert.deleteOne({_id: req.params.id, userId: req.user.sub}));
  if (!r?.deletedCount) throw notFound('No such alert');
  res.json({data: {deleted: true}});
});

// ── Referral code: derived from the account, saved the first time it is shown so a purchase can find it ──

const referralCode = (userId) =>
  `PI${crypto.createHash('sha256').update(`intern-ref:${userId}`).digest('hex').slice(0, 8).toUpperCase()}`;

me.get('/me/referral', async (req, res) => {
  const code = referralCode(req.user.sub);
  await RefCode.updateOne({_id: code}, {$setOnInsert: {userId: req.user.sub}}, {upsert: true});
  const [paid, credit] = await Promise.all([
    Referral.countDocuments({referrerId: req.user.sub, paid: true}),
    Program.findOne({active: true, referral: {$gt: 0}}, {referral: 1}).lean(),
  ]);
  res.json({data: {code, friends: paid, credit: credit?.referral ?? 0}});
});

// ── College ──

me.get('/me/college', async (req, res) => {
  const m = await CollegeMember.findOne({userId: req.user.sub}).lean();
  const c = m && (await College.findById(m.collegeId, {name: 1, city: 1}).lean());
  res.json({data: c ? {name: c.name, city: c.city, rollNo: m.rollNo, joinedAt: m.createdAt} : null});
});

/** Joining is the student's consent for the college to see their progress; leaving takes it back. */
me.post(
  '/me/college',
  validate(z.object({code: z.string().trim().toUpperCase().max(12), rollNo: z.string().trim().max(30).default('')})),
  async (req, res) => {
    const c = await College.findOne({code: req.body.code, status: 'approved'}).lean();
    if (!c) throw notFound('No college with this code');
    try {
      await CollegeMember.create({
        collegeId: String(c._id),
        userId: req.user.sub,
        email: req.user.email,
        rollNo: req.body.rollNo,
      });
    } catch (err) {
      if (err.code === 11000) throw conflict('JOINED', 'You already joined a college; leave it first');
      throw err;
    }
    res.status(201).json({data: {name: c.name, city: c.city}});
  },
);

me.delete('/me/college', async (req, res) => {
  await CollegeMember.deleteOne({userId: req.user.sub});
  res.json({data: {left: true}});
});

// ── Mentor and talent pool ──

me.get('/me/mentor', async (req, res) => {
  const enrolment = await Enrolment.findOne({userId: req.user.sub, status: 'active'}, {mentor: 1, talent: 1}).lean();
  const checkIns = enrolment
    ? await CheckIn.find({enrolmentId: String(enrolment._id)})
        .sort({at: -1})
        .limit(30)
        .lean()
    : [];
  res.json({data: {mentor: enrolment?.mentor ?? null, talent: enrolment?.talent ?? null, checkIns}});
});

/** Whether approved companies may see this intern's track, mark and certificates (never contact details). */
me.put('/me/talent', validate(z.object({open: z.boolean()})), async (req, res) => {
  const done = await Enrolment.findOneAndUpdate(
    {userId: req.user.sub, status: 'active'},
    {$set: {talent: {open: req.body.open, at: new Date()}}},
    {new: true},
  );
  if (!done) throw conflict('NO_PLACE', 'Join the programme first');
  res.json({data: done.talent});
});

// ── Questions under lessons ──

me.get('/lesson-questions/:lessonId', async (req, res) => {
  const lessonId = String(req.params.lessonId);
  res.json({
    data: await LessonQuestion.find(
      {lessonId, hidden: false, $or: [{answeredBy: {$ne: ''}}, {userId: req.user.sub}]},
      {userId: 0},
    )
      .sort({createdAt: -1})
      .limit(50)
      .lean(),
  });
});

me.post(
  '/lesson-questions/:lessonId',
  validate(z.object({text: z.string().trim().min(5).max(1000)})),
  async (req, res) => {
    const lesson =
      isId(req.params.lessonId) && (await Lesson.findOne({_id: req.params.lessonId, published: true}).lean());
    if (!lesson) throw notFound('No such lesson');
    if (!(await takeQuota(`lessonq-${req.user.sub}-${indiaDay()}`, 10)))
      throw conflict('TOO_MANY', 'Up to 10 questions a day');
    const enrolment = await Enrolment.findOne({userId: req.user.sub}).sort({createdAt: -1}).lean();
    const q = await LessonQuestion.create({
      lessonId: String(lesson._id),
      userId: req.user.sub,
      name: shortName(enrolment?.profile?.fullName ?? req.user.email.split('@')[0]),
      text: req.body.text,
    });
    // Pirento AI answers from the lesson's own words; what the lesson does not cover goes to the team.
    const ai = await ask('lessonAnswer', {
      lesson: `${lesson.title}\n\n${lesson.body}`.slice(0, 20_000),
      question: q.text,
    });
    if (ai?.covered && ai.answer) {
      q.set({answer: ai.answer, answeredBy: 'ai'});
      await q.save();
      lessonAnswered(q, lesson.title);
    } else {
      questionToAnswer(q, lesson.title);
    }
    const {userId: _u, ...out} = q.toObject();
    res.status(201).json({data: out});
  },
);
