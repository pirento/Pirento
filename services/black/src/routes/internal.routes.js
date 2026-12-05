// Called by other services only. Account deletion forgets a person's Pirento Black data; a finished paper keeps
// only what /verify shows (title, code, stamp, the PDF's SHA-256), so a copy someone holds can still be checked.
import {Router} from 'express';
import {z} from 'zod';
import {conflict, dropFiles, requireInternal, validate} from '@pirento/shared/server';
import {Business} from '../models/Business.js';
import {Client} from '../models/Client.js';
import {Doc} from '../models/Doc.js';
import {Invoice} from '../models/Invoice.js';
import {Txn} from '../models/Txn.js';
import {Upload} from '../models/Upload.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  if (await Doc.exists({userId, status: 'paying'}))
    throw conflict('DOC_PAYING', 'A Pirento Black document is being paid for. Try again in a minute.');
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
    Doc.updateMany(
      {userId},
      {$set: {userId: 'forgotten', answers: {}, extra: [], signers: []}, $unset: {draft: 1, file: 1}},
    ),
  ]);
  res.json({data: {forgotten: true}});
});
