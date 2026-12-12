// The grievance desk: anyone writes to the grievance officer from /grievance (honeypot `website`, the gateway's
// enquiry limit); the support team acknowledges, resolves or rejects it in admin → Grievances, each move a
// conditional update on the old status, the person told by email.
import {Router} from 'express';
import {z} from 'zod';
import {GRIEVANCE_MOVES, GRIEVANCE_STATUSES, GRIEVANCE_TOPIC_IDS, grievanceDue, toPhone} from '@pirento/shared';
import {
  ACCESS,
  audit,
  badInput,
  conflict,
  isId,
  nextSeq,
  notFound,
  requireRole,
  searchFilter,
  validate,
} from '@pirento/shared/server';
import {Grievance} from '../models/Grievance.js';
import {grievanceCame, grievanceMoved, grievanceTaken} from '../lib/notices.js';

export const publicGrievanceRoutes = Router();

publicGrievanceRoutes.post(
  '/grievances',
  validate(
    z.object({
      name: z.string().trim().min(2, 'Enter your name').max(100),
      email: z.email('Enter a valid email').max(200),
      phone: z.string().trim().max(20).default(''),
      topic: z.enum(GRIEVANCE_TOPIC_IDS),
      ref: z.string().trim().max(40).default(''),
      text: z.string().trim().min(20, 'Tell us what happened in a few sentences').max(4000),
      website: z.string().max(200).default(''), // never shown: only bots fill it in
    }),
  ),
  async (req, res) => {
    const {website, phone, ref, ...body} = req.body;
    if (website) return res.status(201).json({data: {received: true}});
    if (phone && !toPhone(phone)) throw badInput('Enter a 10-digit mobile number, or leave it empty');
    const now = new Date();
    const g = await Grievance.create({
      ...body,
      grievanceNo: (await nextSeq('grievance')) + 700_000,
      email: body.email.toLowerCase(),
      phone: phone ? toPhone(phone) : undefined,
      ref: ref || undefined,
      ...grievanceDue(now),
    });
    grievanceCame(g);
    res.status(201).json({data: {received: true, grievanceNo: g.grievanceNo, ackDueAt: g.ackDueAt, dueAt: g.dueAt}});
  },
);

export const staffGrievanceRoutes = Router();
staffGrievanceRoutes.use('/staff/grievances', requireRole(...ACCESS.support));

/** Open ones by default, the nearest deadline first; ?late=1 for those past a deadline. */
staffGrievanceRoutes.get('/staff/grievances', async (req, res) => {
  const search = searchFilter(req.query.q, 'grievanceNo', ['email', 'name', 'text']);
  const asked = GRIEVANCE_STATUSES.includes(req.query.status) ? req.query.status : null;
  const filter = asked ? {status: asked} : search ? {} : {status: {$in: ['received', 'acknowledged']}};
  if (search) filter.$and = [search];
  if (req.query.late === '1') {
    const now = new Date();
    filter.$or = [
      {status: 'received', ackDueAt: {$lt: now}},
      {status: {$in: ['received', 'acknowledged']}, dueAt: {$lt: now}},
    ];
  }
  if (req.query.count === '1') return res.json({data: {count: await Grievance.countDocuments(filter)}});
  res.json({data: await Grievance.find(filter).sort({dueAt: 1}).limit(200)});
});

staffGrievanceRoutes.post(
  '/staff/grievances/:id/:move',
  validate(z.object({answer: z.string().trim().max(4000).default('')})),
  async (req, res) => {
    const move = GRIEVANCE_MOVES[req.params.move];
    const g = move && isId(req.params.id) && (await Grievance.findById(req.params.id));
    if (!g) throw notFound('Grievance not found');
    const closing = move.to !== 'acknowledged';
    if (closing && req.body.answer.length < 20) throw badInput('Write the decision the person will receive');
    const now = new Date();
    const updated = await Grievance.findOneAndUpdate(
      {_id: g._id, status: {$in: move.from}},
      {
        $set: {
          status: move.to,
          handledBy: req.user.email,
          ...(move.to === 'acknowledged' ? {acknowledgedAt: now} : {closedAt: now, answer: req.body.answer}),
          ...(!g.acknowledgedAt && closing && {acknowledgedAt: now}),
        },
      },
      {new: true},
    );
    if (!updated) throw conflict('MOVED', 'Someone else changed this grievance. Reload it.');
    audit(req, `grievance.${req.params.move}`, `#${g.grievanceNo}`);
    grievanceTaken(g);
    grievanceMoved(updated);
    res.json({data: updated});
  },
);

staffGrievanceRoutes.post(
  '/staff/grievances/:id/notes',
  validate(z.object({body: z.string().trim().min(1).max(2000)})),
  async (req, res) => {
    const g =
      isId(req.params.id) &&
      (await Grievance.findByIdAndUpdate(
        req.params.id,
        {$push: {notes: {by: req.user.email, body: req.body.body}}},
        {new: true},
      ));
    if (!g) throw notFound('Grievance not found');
    audit(req, 'grievance.note', `#${g.grievanceNo}`);
    res.json({data: g});
  },
);
