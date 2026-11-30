// An internship after the offer, on the intern's side: the offer letter signed with Aadhaar eSign on Digio, weekly
// reports, the experience letter once it is done, and rating the company. The team's side is in routes/team.js.
import {Router} from 'express';
import {z} from 'zod';
import {ApiError, conflict, isId, notFound, requireAuth, validate} from '@pirento/shared/server';
import {config, digioOn} from '../config.js';
import {documentStatus, signRequest, signedDocument} from '../lib/digio.js';
import {linesPdf} from '../lib/pdf.js';
import {Application} from '../models/Application.js';
import {Opening} from '../models/Opening.js';

export const internshipRoutes = Router();
internshipRoutes.use('/applications', requireAuth);

const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const own = async (req, status) => {
  const doc =
    isId(req.params.id) &&
    (await Application.findOne({_id: req.params.id, userId: req.user.sub, ...(status && {status: {$in: status}})}));
  if (!doc) throw notFound('No such internship of yours at this stage');
  return doc;
};
const openingOf = (a) => Opening.findById(a.openingId, {title: 1, company: 1}).lean();

function offerLines(a, o) {
  return [
    'OFFER LETTER',
    '',
    `${o?.company ?? 'Pirento'} offers ${a.fullName ?? a.email} an internship as ${o?.title ?? 'intern'}.`,
    `Starts on ${day(a.offer?.start)} for ${a.offer?.weeks ?? '-'} weeks.`,
    `Stipend: ${a.offer?.stipend || 'as agreed'}.`,
    ...(a.offer?.note ? [`Notes: ${a.offer.note}`] : []),
    '',
    'The intern accepts this offer by signing with Aadhaar eSign. The internship is managed on Pirento Intern.',
    `Reference: application ${a._id}`,
  ];
}

/** Sends the offer letter for the intern's Aadhaar eSign (by their email); once per application. */
internshipRoutes.post('/applications/:id/offer-letter', async (req, res) => {
  const a = await own(req, ['offered', 'accepted']);
  if (!digioOn()) throw new ApiError(503, 'DIGIO_OFF', 'Signing with Digio is not switched on yet');
  if (a.offerLetter?.docId) return res.json({data: a.offerLetter});
  const sent = await signRequest({
    fileName: `offer-${a._id}.pdf`,
    pdf: linesPdf(offerLines(a, await openingOf(a))),
    signers: [{identifier: a.email, name: a.fullName ?? a.email}],
    reason: 'Accepting an internship offer',
    callback: `intern-offer-${a._id}`,
  });
  const letter = {docId: sent.id, status: 'requested', at: new Date()};
  await Application.updateOne({_id: a._id, 'offerLetter.docId': {$exists: false}}, {$set: {offerLetter: letter}});
  res.status(201).json({data: letter});
});

internshipRoutes.post('/applications/:id/offer-letter/check', async (req, res) => {
  const a = await own(req);
  if (!a.offerLetter?.docId) throw notFound('No offer letter sent yet');
  if (a.offerLetter.signedAt) return res.json({data: a.offerLetter});
  const status = await documentStatus(a.offerLetter.docId);
  const signed = status === 'completed';
  const doc = await Application.findOneAndUpdate(
    {_id: a._id},
    {$set: {'offerLetter.status': status, ...(signed && {'offerLetter.signedAt': new Date()})}},
    {new: true},
  );
  res.json({data: doc.offerLetter});
});

internshipRoutes.get('/applications/:id/offer-letter/file', async (req, res) => {
  const a = await own(req);
  if (!a.offerLetter?.signedAt) throw conflict('NOT_SIGNED', 'The offer letter is not signed yet');
  const file = await signedDocument(a.offerLetter.docId);
  res.set({'content-type': 'application/pdf', 'content-disposition': `attachment; filename="offer-letter.pdf"`});
  res.send(Buffer.from(await file.arrayBuffer()));
});

/** The experience letter, made from the completed internship; its certificate code is checkable on /verify. */
internshipRoutes.get('/applications/:id/experience-letter', async (req, res) => {
  const a = await own(req, ['completed']);
  const o = await openingOf(a);
  const approved = a.reports.filter((r) => r.status === 'approved').length;
  const pdf = linesPdf([
    'EXPERIENCE LETTER',
    '',
    `This is to say that ${a.fullName ?? a.email} completed an internship as ${o?.title ?? 'intern'} with ${o?.company ?? 'Pirento'}.`,
    `From ${day(a.offer?.start)} to ${day(a.completedAt)}${a.offer?.weeks ? ` (${a.offer.weeks} weeks)` : ''}.`,
    `Tasks completed: ${a.tasks.filter((t) => t.status === 'approved').length}. Weekly reports approved: ${approved}.`,
    '',
    `Certificate ${a.certificateCode}: check it at ${config.siteUrl}/verify/${a.certificateCode}`,
    'Issued through Pirento Intern.',
  ]);
  res.set({'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="experience-letter.pdf"'});
  res.send(pdf);
});

/** A weekly report: one per week, written again only when the team sent it back. */
internshipRoutes.post(
  '/applications/:id/reports',
  validate(z.object({week: z.number().int().min(1).max(52), text: z.string().trim().min(20).max(2000)})),
  async (req, res) => {
    const a = await own(req, ['accepted']);
    const {week, text} = req.body;
    const at = a.reports.find((r) => r.week === week);
    if (at && at.status !== 'redo') throw conflict('SENT', `Week ${week} is already sent`);
    const doc = at
      ? await Application.findOneAndUpdate(
          {_id: a._id, reports: {$elemMatch: {_id: at._id, status: 'redo'}}},
          {$set: {'reports.$.text': text, 'reports.$.status': 'submitted', 'reports.$.at': new Date()}},
          {new: true},
        )
      : await Application.findOneAndUpdate(
          {_id: a._id, 'reports.week': {$ne: week}},
          {$push: {reports: {week, text}}},
          {new: true},
        );
    if (!doc) throw conflict('SENT', `Week ${week} is already sent`);
    res.status(201).json({data: doc});
  },
);

/** The intern rates the company once the internship is done; shown only as an average on its page. */
internshipRoutes.post(
  '/applications/:id/rating',
  validate(z.object({stars: z.number().int().min(1).max(5), comment: z.string().trim().max(500).default('')})),
  async (req, res) => {
    const a = await own(req, ['completed']);
    const doc = await Application.findOneAndUpdate(
      {_id: a._id, 'rating.byIntern.stars': {$exists: false}},
      {$set: {'rating.byIntern': {...req.body, at: new Date()}}},
      {new: true},
    );
    if (!doc) throw conflict('RATED', 'You rated this internship already');
    res.json({data: doc});
  },
);
