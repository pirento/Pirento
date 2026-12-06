// A person's Pirento Black documents: start one, answer (each answer brings Pirento AI's draft and its next
// questions), the cut and watermarked preview, pay (with an e-stamp), check the signing, download the finished PDF.
import {Router} from 'express';
import {z} from 'zod';
import {BLACK_DOCS, blackDoc} from '@pirento/shared';
import {badInput, isId, nextSeq, notFound, validate} from '@pirento/shared/server';
import {Doc} from '../models/Doc.js';
import {readSettings} from '../models/Settings.js';
import {checkSigning, draftRound, fileOf, mergeAnswers, payDoc, previewPdf, view} from '../lib/docs.js';

export const docRoutes = Router();

const mine = async (req) => {
  const doc = isId(req.params.id) && (await Doc.findOne({_id: req.params.id, userId: req.owner}));
  if (!doc) throw notFound('No document of yours has this id');
  return doc;
};

/** What can be made, with today's prices and the e-stamps on offer (state, value, price); no tags leave. */
docRoutes.get('/docs/catalogue', async (_req, res) => {
  const s = await readSettings();
  res.json({
    data: {
      docs: BLACK_DOCS.map(({id, title, category, stamp}) => ({
        id,
        title,
        category,
        stamp,
        price: s.docPrices?.[id] ?? null,
      })),
      stamps: (s.stamps ?? []).map(({state, value, price}) => ({state, value, price})),
    },
  });
});

docRoutes.get('/docs', async (req, res) => {
  const docs = await Doc.find({userId: req.owner}, {file: 0}).sort({createdAt: -1}).limit(100).lean();
  res.json({data: docs.map(view)});
});

docRoutes.post('/docs', validate(z.object({template: z.string().max(60)})), async (req, res) => {
  const t = blackDoc(req.body.template);
  if (!t) throw badInput('Pick a document from the list');
  // shortcut: drafts are not capped per person; a daily cap (like AI messages) if people start hundreds.
  const doc = await Doc.create({
    no: await nextSeq('black-doc'),
    userId: req.owner,
    ...(req.pro && {by: req.user.sub}),
    template: t.id,
    title: t.title,
  });
  res.status(201).json({data: view(doc)});
});

docRoutes.get('/docs/:id', async (req, res) => {
  res.json({data: view(await mine(req))});
});

/** Saves answers; with `draft`, runs an AI round (the draft and its next questions). */
docRoutes.put(
  '/docs/:id',
  validate(
    z.object({answers: z.record(z.string(), z.string().max(1000)).default({}), draft: z.boolean().default(true)}),
  ),
  async (req, res) => {
    const doc = await mine(req);
    if (doc.status !== 'draft') throw badInput('A paid document cannot change');
    const {answers, problem} = mergeAnswers(doc, req.body.answers);
    if (problem) throw badInput(problem);
    let saved = await Doc.findOneAndUpdate({_id: doc._id, status: 'draft'}, {$set: {answers}}, {new: true});
    if (req.body.draft) saved = await draftRound(saved);
    res.json({data: view(saved)});
  },
);

docRoutes.get('/docs/:id/preview.pdf', async (req, res) => {
  const doc = await mine(req);
  if (!doc.draft?.paragraphs?.length) throw badInput('No draft yet');
  res.set({'content-type': 'application/pdf', 'content-disposition': `attachment; filename="preview-${doc.no}.pdf"`});
  res.send(previewPdf(doc));
});

docRoutes.post(
  '/docs/:id/pay',
  validate(
    z.object({
      stamp: z
        .object({state: z.string().max(60), value: z.number().int().min(1)})
        .nullable()
        .default(null),
      sign: z.boolean().default(true),
    }),
  ),
  async (req, res) => {
    res.json({data: view(await payDoc(await mine(req), req.body, req))});
  },
);

docRoutes.post('/docs/:id/check', async (req, res) => {
  res.json({data: view(await checkSigning(await mine(req)))});
});

docRoutes.get('/docs/:id/file', async (req, res) => {
  const doc = await mine(req);
  if (doc.status !== 'ready') throw badInput('The document is not finished yet');
  res.set({'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${doc.code}.pdf"`});
  res.send(await fileOf(doc));
});

/** A draft not paid for may go. */
docRoutes.delete('/docs/:id', async (req, res) => {
  const gone = isId(req.params.id) && (await Doc.deleteOne({_id: req.params.id, userId: req.owner, status: 'draft'}));
  if (!gone?.deletedCount) throw notFound('Only a draft not paid for can be deleted');
  res.json({data: {deleted: true}});
});
