// Approved companies browse interns who chose to be shown (the talent pool) and invite one to apply to an opening.
// They see a short name, the track, the programme mark, certificates, the portfolio link and past company
// ratings; never an email, a phone or a resume until the intern applies.
import {Router} from 'express';
import {z} from 'zod';
import {shortName} from '@pirento/shared';
import {conflict, isId, notFound, requireAuth, validate} from '@pirento/shared/server';
import {invitedToApply} from '../lib/notices.js';
import {scoreOf} from '../lib/program.js';
import {Application} from '../models/Application.js';
import {Certificate} from '../models/Certificate.js';
import {Enrolment} from '../models/Enrolment.js';
import {Opening} from '../models/Opening.js';
import {Portfolio} from '../models/Portfolio.js';
import {requireEmployer} from './opening.routes.js';

export const talentRoutes = Router();
talentRoutes.use('/employer/talent', requireAuth, requireEmployer);

talentRoutes.get('/employer/talent', async (req, res) => {
  const track = String(req.query.track ?? '').slice(0, 40);
  const people = await Enrolment.find(
    {status: 'active', 'talent.open': true, ...(track && {'profile.track': track})},
    {userId: 1, profile: 1, score: 1},
  )
    .sort({'talent.at': -1})
    .limit(100);
  const ids = people.map((p) => p.userId);
  const [certs, portfolios, rated] = await Promise.all([
    Certificate.aggregate([{$match: {userId: {$in: ids}}}, {$group: {_id: '$userId', n: {$sum: 1}}}]),
    Portfolio.find({userId: {$in: ids}, public: true}, {userId: 1, handle: 1}).lean(),
    Application.aggregate([
      {$match: {userId: {$in: ids}, 'rating.byCompany.stars': {$gte: 1}}},
      {$group: {_id: '$userId', avg: {$avg: '$rating.byCompany.stars'}, n: {$sum: 1}}},
    ]),
  ]);
  const of = (rows, id) => rows.find((r) => (r._id ?? r.userId) === id);
  const out = [];
  for (const p of people) {
    const score = await scoreOf(p).catch(() => null);
    out.push({
      id: p._id,
      name: shortName(p.profile?.fullName),
      track: p.profile?.track ?? '',
      skills: p.profile?.skills ?? [],
      mark: score?.total ?? null,
      grade: score?.grade ?? null,
      certificates: of(certs, p.userId)?.n ?? 0,
      portfolio: of(portfolios, p.userId)?.handle ?? null,
      rating: of(rated, p.userId)
        ? {average: Math.round(of(rated, p.userId).avg * 10) / 10, count: of(rated, p.userId).n}
        : null,
    });
  }
  res.json({data: out});
});

/** Tells the intern this company would like them to apply to one of its open openings. Once per opening. */
talentRoutes.post(
  '/employer/talent/:id/invite',
  validate(z.object({openingId: z.string().max(40)})),
  async (req, res) => {
    const e =
      isId(req.params.id) &&
      (await Enrolment.findOne({_id: req.params.id, status: 'active', 'talent.open': true}).lean());
    if (!e) throw notFound('This intern is not in the talent pool');
    const o =
      isId(req.body.openingId) &&
      (await Opening.findOne({_id: req.body.openingId, employerId: String(req.employer._id), open: true}).lean());
    if (!o) throw conflict('NO_OPENING', 'Choose one of your open openings');
    invitedToApply(e.userId, req.employer, o);
    res.json({data: {invited: true}});
  },
);
