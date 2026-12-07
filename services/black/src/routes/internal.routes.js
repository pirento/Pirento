// Called by other services only. Account deletion forgets a person's Pirento Black data; a finished paper keeps
// only what /verify shows (title, code, stamp, the PDF's SHA-256), so a copy someone holds can still be checked.
// A professional's client accounts go with them; their paid bills stay as figures, without names.
import {Router} from 'express';
import {z} from 'zod';
import {conflict, dropFiles, exportRoute, requireInternal, validate} from '@pirento/shared/server';
import {Business} from '../models/Business.js';
import {Client} from '../models/Client.js';
import {Doc} from '../models/Doc.js';
import {Invoice} from '../models/Invoice.js';
import {Pro} from '../models/Pro.js';
import {Filing} from '../models/Filing.js';
import {ProBill} from '../models/ProBill.js';
import {ProClient} from '../models/ProClient.js';
import {ProMandate} from '../models/ProMandate.js';
import {Usage} from '../models/Usage.js';
import {checkDocs} from '../lib/jobs.js';
import {runBilling} from '../lib/proBills.js';
import {Txn} from '../models/Txn.js';
import {Upload} from '../models/Upload.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

/** The person's own records for their data download (auth's /auth/me/export). */
exportRoute(internalRoutes, (userId) => ({
  professional: Pro.find({_id: userId}),
  clientCards: ProClient.find({proId: userId}),
  business: Business.find({_id: userId}),
  clients: Client.find({userId}),
  invoices: Invoice.find({userId}),
  bankLines: Txn.find({userId}),
  uploads: Upload.find({userId}),
  documents: Doc.find({userId}).select('-draft'), // the draft text is paid for; the paid PDF is on the page
  filings: Filing.find({owner: userId}),
}));

/** Drops one set of books: a person's own, or a client account a professional kept (pc-<id>). */
async function dropBooks(userId) {
  const kept = await Doc.find({userId, status: {$ne: 'draft'}}, {file: 1}).lean();
  const uploads = await Upload.find({userId}, {file: 1}).lean();
  await dropFiles([...kept.map((d) => d.file), ...uploads.map((u) => u.file)].filter(Boolean));
  await Promise.all([
    // Books are the person's own records, not tax records Pirento must keep: all of them go.
    Business.deleteOne({_id: userId}),
    Client.deleteMany({userId}),
    Invoice.deleteMany({userId}),
    Upload.deleteMany({userId}),
    Txn.deleteMany({userId}),
    Doc.deleteMany({userId, status: 'draft'}),
    // A filed return is the department's record; Pirento's copy of it goes too.
    Filing.deleteMany({owner: userId}),
    Doc.updateMany(
      {userId},
      {$set: {userId: 'forgotten', answers: {}, extra: [], signers: []}, $unset: {draft: 1, file: 1, by: 1}},
    ),
  ]);
}

internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  if (await Doc.exists({$or: [{userId}, {by: userId}], status: 'paying'}))
    throw conflict('DOC_PAYING', 'A Pirento Black document is being paid for. Try again in a minute.');
  // A professional's unpaid bill is money owed; it is paid (or written off by the team) before the account goes.
  if (await Filing.exists({$or: [{owner: userId}, {userId}], status: 'paying'}))
    throw conflict('FILING_PAYING', 'A return is being submitted. Try again in a minute.');
  if (await ProBill.exists({proId: userId, status: {$ne: 'paid'}}))
    throw conflict('PRO_BILL_UNPAID', 'A Pirento Black daily bill is unpaid. Pay it under Billing first.');
  await dropBooks(userId);
  // A professional's certificate is in the bucket or on the record: both go.
  const pro = await Pro.findById(userId).select('+certificate.file').lean();
  if (pro?.certificate?.file) await dropFiles([pro.certificate.file]);
  // The client accounts a professional made hold their clients' details: they go with the professional.
  const made = await ProClient.find({proId: userId, via: 'made'}, {owner: 1}).lean();
  for (const c of made) await dropBooks(c.owner);
  await Promise.all([
    Pro.deleteOne({_id: userId}),
    ProClient.deleteMany({$or: [{proId: userId}, {owner: userId}]}),
    ProMandate.deleteOne({_id: userId}),
    Usage.updateMany({proId: userId}, {$set: {proId: 'forgotten'}, $unset: {client: 1, note: 1, clientId: 1}}),
    ProBill.updateMany({proId: userId}, {$set: {proId: 'forgotten'}}),
    Doc.updateMany({by: userId}, {$unset: {by: 1}}),
    Filing.updateMany({userId}, {$set: {userId: 'forgotten'}, $unset: {by: 1}}),
  ]);
  res.json({data: {forgotten: true}});
});

/** Tests run the timed work at a chosen time: professionals' bills made and taken, signing checked. */
internalRoutes.post('/internal/run-jobs', validate(z.object({at: z.coerce.date()})), async (req, res) => {
  await runBilling(req.body.at);
  await checkDocs(req.body.at);
  res.json({data: {ran: true}});
});

/** Vault → From Pirento: the person's own finished Black papers (their firm's books only), with the verify code. */
internalRoutes.post('/internal/papers', validate(z.object({userId: z.string()})), async (req, res) => {
  const docs = await Doc.find({userId: req.body.userId, status: 'ready'}, {title: 1, code: 1, updatedAt: 1})
    .sort({updatedAt: -1})
    .limit(100)
    .lean();
  res.json({
    data: docs.map((d) => ({
      kind: 'Pirento Black',
      title: d.title,
      number: d.code,
      link: '/black/dashboard/studio',
      at: d.updatedAt,
    })),
  });
});
