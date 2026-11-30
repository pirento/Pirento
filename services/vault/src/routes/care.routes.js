// Looking after a vault day to day: records whose provider holds no nominee (judged on the server, only the verdict
// leaves), the calendar of dates kept in records and documents, filling a record from a scanned policy or statement
// with Pirento AI, and sharing chosen records and documents with family to read now.
import {Router} from 'express';
import {z} from 'zod';
import {VAULT_KINDS, missesNominee, validateRecord, vaultKind} from '@pirento/shared';
import {ApiError, badInput, callService, conflict, isId, notFound, openFile, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Record} from '../models/Record.js';
import {VaultFile, WITHOUT_BYTES} from '../models/VaultFile.js';
import {VaultShare} from '../models/VaultShare.js';
import {contactsOf} from '../lib/contacts.js';
import {giveSlot, takeSlot} from '../lib/limits.js';
import {logAction} from '../lib/log.js';
import {sharedWithYou} from '../lib/notices.js';
import {requireFresh, requireUnlock} from '../lib/unlock.js';
import {openFields} from './record.routes.js';

export const careRoutes = Router();

/** Records with a nominee field left empty: the nominee with the bank, insurer or fund is missing. */
careRoutes.get('/checks', requireUnlock, async (req, res) => {
  const kinds = VAULT_KINDS.filter((k) => k.fields.some((f) => f.id === 'nominee')).map((k) => k.id);
  const records = await Record.find({userId: req.user.sub, kind: {$in: kinds}});
  const gaps = records
    .filter((r) => missesNominee(r.kind, openFields(r)))
    .map((r) => ({_id: r._id, kind: r.kind, title: r.title}));
  res.set('cache-control', 'no-store').json({data: {gaps, checked: records.length}});
});

/** Dates ahead in the next year: record dates (renewals, dues) and document expiries. Titles and dates are plain. */
careRoutes.get('/calendar', async (req, res) => {
  const now = new Date(Date.now() - 86_400_000);
  const until = new Date(Date.now() + 366 * 86_400_000);
  const [records, files] = await Promise.all([
    Record.find({userId: req.user.sub, 'dates.on': {$gte: now, $lte: until}}, {title: 1, kind: 1, dates: 1}).lean(),
    VaultFile.find(
      {userId: req.user.sub, expiresOn: {$gte: now, $lte: until}},
      {name: 1, label: 1, expiresOn: 1},
    ).lean(),
  ]);
  const events = [
    ...records.flatMap((r) =>
      r.dates
        .filter((d) => d.on >= now && d.on <= until)
        .map((d) => ({on: d.on, what: d.label, title: r.title, kind: r.kind, recordId: r._id})),
    ),
    ...files.map((f) => ({on: f.expiresOn, what: 'Expires', title: f.label || f.name, fileId: f._id})),
  ].sort((a, b) => a.on - b.on);
  res.json({data: events});
});

/**
 * Pirento AI reads a photo or PDF of a policy, statement or passbook and suggests a record: its kind, title and
 * fields. Nothing is saved; the owner checks it in the form. The scan goes to the AI for this one reading only.
 */
careRoutes.post(
  '/records/scan',
  requireUnlock,
  validate(
    z.object({
      type: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
      data: z.string().max(7_000_000), // base64, about 5 MB
    }),
  ),
  async (req, res) => {
    const pdf = req.body.type === 'application/pdf';
    const kinds = VAULT_KINDS.map((k) => ({id: k.id, label: k.label, fields: k.fields.map((f) => f.id)}));
    const read = await callService(
      config.aiUrl,
      '/internal/jobs/vaultRecord',
      {
        input: {task: 'Suggest a vault record from this document.', kinds},
        attachments: [
          {
            type: pdf ? 'document' : 'image',
            source: {type: 'base64', media_type: req.body.type, data: req.body.data},
          },
        ],
      },
      {timeoutMs: 120_000},
    ).catch((err) => {
      if (err.code === 'AI_OFF')
        throw new ApiError(503, 'AI_OFF', 'Pirento AI is not switched on. Fill it in by hand.');
      throw new ApiError(502, 'AI_FAILED', 'Pirento AI could not read it. Fill it in by hand.');
    });
    const fields = Object.fromEntries((read.fields ?? []).map((f) => [f.id, String(f.value ?? '')]));
    const checked = validateRecord(read.kind, read.title || 'Untitled', fields);
    if (checked.error) throw badInput(`Pirento AI read it, but: ${checked.error}. Fill it in by hand.`);
    await logAction(req.user.sub, 'record.scan', {target: read.kind, pin: true});
    res.set('cache-control', 'no-store').json({data: checked.data});
  },
);

// ── Family: read-only sharing by Bharat ID ──

const SHAREABLE = {records: Record, files: VaultFile};

/** What the owner shares, and with whom. */
careRoutes.get('/shares', async (req, res) => {
  res.json({data: await VaultShare.find({ownerId: req.user.sub}).sort({viewerName: 1}).lean()});
});

careRoutes.post(
  '/shares',
  requireFresh,
  validate(
    z.object({
      bharatId: z.string().trim().max(20),
      type: z.enum(['records', 'files']),
      itemId: z.string().max(40),
    }),
  ),
  async (req, res) => {
    const ownerId = req.user.sub;
    const Model = SHAREABLE[req.body.type];
    const item = isId(req.body.itemId) && (await Model.findOne({_id: req.body.itemId, userId: ownerId}, WITHOUT_BYTES));
    if (!item) throw notFound('Choose one of your own items');
    const viewer = await callService(config.identityUrl, '/internal/holder', {bharatId: req.body.bharatId});
    if (viewer.userId === ownerId) throw badInput('That is your own Bharat ID');
    // A new person takes a family slot; more items for someone already shared with do not.
    const known = await VaultShare.exists({ownerId, viewerId: viewer.userId});
    if (!known) await takeSlot(ownerId, 'family');
    const owner = await contactsOf(ownerId);
    const title = item.title ?? item.label ?? item.name;
    try {
      const share = await VaultShare.create({
        ownerId,
        ownerName: owner.name,
        viewerId: viewer.userId,
        viewerName: viewer.name,
        type: req.body.type,
        itemId: String(item._id),
        title,
      });
      await logAction(ownerId, 'share.add', {target: `${title} with ${viewer.name}`, pin: true});
      sharedWithYou(viewer.userId, owner.name, title);
      res.status(201).json({data: share});
    } catch (err) {
      if (!known) await giveSlot(ownerId, 'family');
      if (err.code === 11000) throw conflict('SHARED', 'Already shared with them');
      throw err;
    }
  },
);

careRoutes.delete('/shares/:id', requireFresh, async (req, res) => {
  const share = isId(req.params.id) && (await VaultShare.findOneAndDelete({_id: req.params.id, ownerId: req.user.sub}));
  if (!share) throw notFound('Not found');
  if (!(await VaultShare.exists({ownerId: req.user.sub, viewerId: share.viewerId}))) {
    await giveSlot(req.user.sub, 'family');
  }
  await logAction(req.user.sub, 'share.remove', {target: `${share.title} with ${share.viewerName}`, pin: true});
  res.json({data: {deleted: true}});
});

/** What family shared with me, opened with my own PIN. Items deleted by their owner simply drop out. */
careRoutes.get('/shared', requireUnlock, async (req, res) => {
  const shares = await VaultShare.find({viewerId: req.user.sub}).lean();
  const ids = (type) => shares.filter((s) => s.type === type).map((s) => s.itemId);
  const [records, files] = await Promise.all([
    Record.find({_id: {$in: ids('records')}}),
    VaultFile.find({_id: {$in: ids('files')}}, WITHOUT_BYTES).lean(),
  ]);
  const owner = (id) => shares.find((s) => s.itemId === String(id))?.ownerName ?? '';
  const ok = (doc) => shares.some((s) => s.itemId === String(doc._id) && s.ownerId === doc.userId);
  res.set('cache-control', 'no-store').json({
    data: {
      records: records
        .filter(ok)
        .map((r) => ({_id: r._id, kind: r.kind, title: r.title, from: owner(r._id), fields: openFields(r)})),
      files: files
        .filter(ok)
        .map((f) => ({_id: f._id, name: f.name, size: f.size, label: f.label, from: owner(f._id)})),
    },
  });
});

careRoutes.get('/shared/files/:id', requireFresh, async (req, res) => {
  const share = await VaultShare.findOne({viewerId: req.user.sub, type: 'files', itemId: String(req.params.id)});
  const file = share && isId(req.params.id) && (await VaultFile.findOne({_id: req.params.id, userId: share.ownerId}));
  if (!file) throw notFound('Not found');
  await logAction(share.ownerId, 'share.file', {target: file.name, by: 'family'});
  res.set({
    'content-type': 'application/octet-stream',
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'cache-control': 'no-store',
  });
  res.send(await openFile(config.key, file));
});

/**
 * "Ask your vault": a question answered by Pirento AI from the person's own records, opened on the server for this
 * one answer and never kept. Secret fields (passwords, account and policy numbers) are never sent, nor passwords or
 * file contents. It uses one of their daily Pirento AI answers.
 */
careRoutes.post(
  '/ask',
  requireUnlock,
  validate(z.object({question: z.string().trim().min(5).max(500)})),
  async (req, res) => {
    const userId = req.user.sub;
    const [records, files] = await Promise.all([
      Record.find({userId}).sort({updatedAt: -1}).limit(200),
      VaultFile.find({userId}, {name: 1, label: 1, expiresOn: 1}).limit(200).lean(),
    ]);
    const open = records.map((r) => {
      const secret = new Set((vaultKind(r.kind)?.fields ?? []).filter((f) => f.type === 'secret').map((f) => f.id));
      const fields = Object.fromEntries(Object.entries(openFields(r)).filter(([k]) => !secret.has(k)));
      return {kind: vaultKind(r.kind)?.label ?? r.kind, title: r.title, fields};
    });
    const out = await callService(
      config.aiUrl,
      '/internal/jobs/vaultAnswer',
      {
        userId,
        input: {
          question: req.body.question,
          records: open,
          documents: files.map((f) => ({
            name: f.label || f.name,
            expires: f.expiresOn?.toISOString().slice(0, 10) ?? null,
          })),
        },
      },
      {timeoutMs: 90_000},
    );
    await logAction(userId, 'ask', {pin: true});
    res.set('cache-control', 'no-store').json({data: out});
  },
);
