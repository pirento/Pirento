// The team's side of the internship pipeline, used twice: staff see every application, a company only those on
// its own openings. `scope(req)` gives that filter. Every move is conditional on the status it was read in.
import {Router} from 'express';
import {z} from 'zod';
import {audit, callService, conflict, isId, isStaff, notFound, searchFilter, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Application} from '../models/Application.js';
import {Certificate} from '../models/Certificate.js';
import {Opening} from '../models/Opening.js';
import {Resume} from '../models/Resume.js';
import {TEAM_MOVES, canMove, tasksDone} from '../lib/pipeline.js';
import {newCertificateCode} from '../lib/certificate.js';
import {sendFile} from '../lib/files.js';
import {applicationMoved, internshipNews, internshipTask, internshipTaskReviewed, stipendPaid} from '../lib/notices.js';

const moveBody = z.object({
  to: z.enum(['shortlisted', 'interview', 'offered', 'declined', 'completed']),
  interview: z
    .object({
      at: z.coerce.date(),
      link: z.string().trim().max(300).default(''),
      note: z.string().trim().max(500).default(''),
    })
    .optional(),
  offer: z
    .object({
      start: z.coerce.date(),
      weeks: z.number().int().min(1).max(52),
      stipend: z.string().trim().max(60).default(''),
      note: z.string().trim().max(1000).default(''),
    })
    .optional(),
});

export function teamRoutes(scope) {
  const r = Router();
  const one = async (req) => {
    const doc = isId(req.params.id) && (await Application.findOne({_id: req.params.id, ...scope(req)}));
    if (!doc) throw notFound('Application not found');
    return doc;
  };
  const log = (req, action, a, extra) => isStaff(req) && audit(req, action, a.email, extra);

  /** The queue: newest first, by status or opening, searchable by email or name. */
  r.get('/', async (req, res) => {
    const filter = {...scope(req), ...searchFilter(req.query.q, null, ['email', 'fullName'])};
    if (typeof req.query.status === 'string' && req.query.status) filter.status = req.query.status;
    if (typeof req.query.openingId === 'string' && isId(req.query.openingId)) filter.openingId = req.query.openingId;
    const apps = await Application.find(filter).sort({updatedAt: -1}).limit(300).lean();
    const openings = await Opening.find({_id: {$in: apps.map((a) => a.openingId)}}, {title: 1, company: 1}).lean();
    const byId = Object.fromEntries(openings.map((o) => [String(o._id), o]));
    const withResume = new Set(
      (await Resume.find({userId: {$in: apps.map((a) => a.userId)}}, {userId: 1}).lean()).map((x) => x.userId),
    );
    res.json({
      data: apps.map((a) => ({...a, opening: byId[a.openingId] ?? null, hasResume: withResume.has(a.userId)})),
    });
  });

  r.get('/:id/resume', async (req, res) => {
    const app = await one(req);
    const file = await Resume.findOne({userId: app.userId});
    if (!file) throw notFound('This applicant has no resume on file');
    log(req, 'application.resume', app);
    await sendFile(res, file);
  });

  r.post('/:id/move', validate(moveBody), async (req, res) => {
    const app = await one(req);
    const {to} = req.body;
    if (!canMove(TEAM_MOVES, app.status, to))
      throw conflict('BAD_MOVE', `An application that is ${app.status} cannot become ${to}`);
    const set = {status: to};
    if (to === 'interview') {
      if (!req.body.interview) throw conflict('NEEDS_TIME', 'Set the interview time');
      set.interview = req.body.interview;
    }
    if (to === 'offered') {
      if (!req.body.offer) throw conflict('NEEDS_OFFER', 'Set the start date and length');
      set.offer = req.body.offer;
    }
    if (to === 'completed') {
      if (!tasksDone(app.tasks)) throw conflict('TASKS_OPEN', 'Approve every task before completing the internship');
      if (app.reports.some((r) => r.status === 'submitted')) {
        throw conflict('REPORTS_OPEN', 'Review every weekly report before completing the internship');
      }
      const opening = await Opening.findById(app.openingId).lean();
      // One certificate per internship: its track is the application, so a repeat finds the first one.
      const track = `internship-${app._id}`;
      const cert =
        (await Certificate.findOne({userId: app.userId, track})) ??
        (await Certificate.create({
          code: newCertificateCode(),
          kind: 'internship',
          userId: app.userId,
          fullName: app.fullName ?? app.email,
          track,
          title: opening?.title ?? 'Internship',
          company: opening?.company ?? 'Pirento',
          weeks: app.offer?.weeks,
        }));
      Object.assign(set, {completedAt: new Date(), certificateCode: cert.code});
    }
    const doc = await Application.findOneAndUpdate(
      {_id: app._id, status: app.status},
      {$set: set, $push: {history: {status: to, by: req.user.email}}},
      {new: true},
    );
    if (!doc) throw conflict('CHANGED', 'Someone else moved this application. Reload and try again.');
    log(req, `application.${to}`, doc);
    applicationMoved(doc, to);
    res.json({data: doc});
  });

  r.post(
    '/:id/tasks',
    validate(
      z.object({
        title: z.string().trim().min(3).max(120),
        detail: z.string().trim().max(2000).default(''),
        due: z.coerce.date().optional(),
      }),
    ),
    async (req, res) => {
      const app = await one(req);
      const doc = await Application.findOneAndUpdate(
        {_id: app._id, status: 'accepted'},
        {$push: {tasks: req.body}},
        {new: true},
      );
      if (!doc) throw conflict('NOT_RUNNING', 'Tasks are set only while the internship is running');
      log(req, 'application.task', doc, req.body.title);
      internshipTask(doc, req.body.title);
      res.status(201).json({data: doc});
    },
  );

  r.patch(
    '/:id/tasks/:taskId',
    validate(z.object({status: z.enum(['approved', 'redo']), feedback: z.string().trim().max(1000).default('')})),
    async (req, res) => {
      const app = await one(req);
      if (!isId(req.params.taskId)) throw notFound('Task not found');
      const doc = await Application.findOneAndUpdate(
        {_id: app._id, status: 'accepted', tasks: {$elemMatch: {_id: req.params.taskId, status: 'submitted'}}},
        {$set: {'tasks.$.status': req.body.status, 'tasks.$.feedback': req.body.feedback}},
        {new: true},
      );
      if (!doc) throw conflict('NOT_SUBMITTED', 'This task is not waiting for review');
      const task = doc.tasks.id(req.params.taskId);
      log(req, `application.task.${req.body.status}`, doc, task.title);
      internshipTaskReviewed(doc, task, req.body.status, req.body.feedback);
      res.json({data: doc});
    },
  );

  /** Approves a weekly report or sends it back with a note. */
  r.patch(
    '/:id/reports/:reportId',
    validate(z.object({status: z.enum(['approved', 'redo']), feedback: z.string().trim().max(1000).default('')})),
    async (req, res) => {
      const app = await one(req);
      if (!isId(req.params.reportId)) throw notFound('Report not found');
      const doc = await Application.findOneAndUpdate(
        {_id: app._id, reports: {$elemMatch: {_id: req.params.reportId, status: 'submitted'}}},
        {$set: {'reports.$.status': req.body.status, 'reports.$.feedback': req.body.feedback}},
        {new: true},
      );
      if (!doc) throw conflict('NOT_SUBMITTED', 'This report is not waiting for review');
      const week = doc.reports.id(req.params.reportId).week;
      log(req, `application.report.${req.body.status}`, doc, `week ${week}`);
      internshipNews(
        doc,
        req.body.status === 'approved' ? `Week ${week} report approved` : `Week ${week} report sent back`,
        req.body.feedback || 'Open your internship to see it.',
      );
      res.json({data: doc});
    },
  );

  /** The company (or staff) rates the intern once it is done; approved companies see it in the talent pool. */
  r.post(
    '/:id/rating',
    validate(z.object({stars: z.number().int().min(1).max(5), comment: z.string().trim().max(500).default('')})),
    async (req, res) => {
      const app = await one(req);
      const doc = await Application.findOneAndUpdate(
        {_id: app._id, status: 'completed', 'rating.byCompany.stars': {$exists: false}},
        {$set: {'rating.byCompany': {...req.body, at: new Date()}}},
        {new: true},
      );
      if (!doc) throw conflict('RATED', 'Rate a completed internship, once');
      log(req, 'application.rated', doc, `${req.body.stars}/5`);
      res.json({data: doc});
    },
  );

  /**
   * A month's stipend, wallet to wallet: from the company owner's Pirento wallet to the intern's, in one SQL
   * transaction (ref per application and month, so it moves once). Companies only; staff never pay for them.
   */
  r.post(
    '/:id/stipend',
    validate(
      z.object({
        month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose the month'),
        amountRupees: z.number().int().min(1).max(500_000),
      }),
    ),
    async (req, res) => {
      if (!req.employer) throw conflict('COMPANY_ONLY', 'Only the company pays its interns');
      const app = await one(req);
      if (!['accepted', 'completed'].includes(app.status)) throw conflict('NOT_RUNNING', 'Pay a running internship');
      const {month, amountRupees} = req.body;
      if (app.stipends.some((p) => p.month === month)) throw conflict('PAID', `${month} is paid already`);
      const ref = `intern-stipend-${app._id}-${month}`;
      const amount = amountRupees * 100;
      await callService(config.walletUrl, '/internal/transfer', {
        from: req.user.sub,
        to: app.userId,
        amount,
        ref,
        note: `Pirento Intern · stipend ${month}`,
      });
      const doc = await Application.findOneAndUpdate(
        {_id: app._id, 'stipends.month': {$ne: month}},
        {$push: {stipends: {month, amount, ref, at: new Date()}}},
        {new: true},
      );
      if (doc) stipendPaid(doc, amount, month);
      res.json({data: doc ?? (await Application.findById(app._id))});
    },
  );

  return r;
}
