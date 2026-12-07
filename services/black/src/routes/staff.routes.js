// Admin → Pirento Black: each document's price, the e-stamps on offer and professionals' work prices (finance and
// superadmins, ACCESS.pricing); the documents made (numbers and status only, never the answers), professionals to
// check and their daily bills, for the team (ACCESS.black).
import {Router} from 'express';
import {z} from 'zod';
import {BLACK_DOCS, PRICED_WORK, STATE_NAMES} from '@pirento/shared';
import {
  ACCESS,
  audit,
  badInput,
  clearStaffNotices,
  conflict,
  notFound,
  openFile,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {proNews} from '../lib/notices.js';
import {Pro} from '../models/Pro.js';
import {Filing} from '../models/Filing.js';
import {ProBill} from '../models/ProBill.js';
import {ProClient} from '../models/ProClient.js';
import {hasBharatId} from './pro.routes.js';
import {Doc} from '../models/Doc.js';
import {readSettings, saveSettings} from '../models/Settings.js';

export const staffRoutes = Router();
const team = requireRole(...ACCESS.black);
const money = requireRole(...ACCESS.pricing);

staffRoutes.get('/staff/settings', team, async (_req, res) => {
  res.json({data: await readSettings()});
});

const paise = z.number().int().min(100).max(10_000_000);
staffRoutes.put(
  '/staff/settings',
  money,
  validate(
    z.object({
      docPrices: z.record(z.string(), paise.nullable()).optional(),
      stamps: z
        .array(z.object({state: z.string().max(60), value: paise, tag: z.string().trim().min(1).max(80), price: paise}))
        .max(200)
        .optional(),
      workPrices: z.record(z.string(), z.number().int().min(0).max(10_000_000).nullable()).optional(),
      proLimit: z.number().int().min(0).max(100_000_000).nullable().optional(),
    }),
  ),
  async (req, res) => {
    const set = {};
    if (req.body.docPrices) {
      const ids = new Set(BLACK_DOCS.map((d) => d.id));
      const bad = Object.keys(req.body.docPrices).find((id) => !ids.has(id));
      if (bad) throw badInput(`No document ${bad}`);
      set.docPrices = Object.fromEntries(Object.entries(req.body.docPrices).filter(([, v]) => v));
    }
    if (req.body.stamps) {
      const states = new Set(STATE_NAMES);
      const bad = req.body.stamps.find((s) => !states.has(s.state));
      if (bad) throw badInput(`${bad.state} is not a state or union territory`);
      // The person pays at least the stamp's face value: Pirento never sells a stamp below its duty.
      if (req.body.stamps.some((s) => s.price < s.value)) throw badInput('A stamp’s price cannot be below its value');
      set.stamps = req.body.stamps;
    }
    if (req.body.workPrices) {
      const bad = Object.keys(req.body.workPrices).find((k) => !PRICED_WORK.includes(k));
      if (bad) throw badInput(`No work called ${bad}`);
      set.workPrices = Object.fromEntries(Object.entries(req.body.workPrices).filter(([, v]) => v));
    }
    if (req.body.proLimit !== undefined) set.proLimit = req.body.proLimit || null;
    const saved = await saveSettings(set);
    audit(req, 'black.settings', 'documents', Object.keys(set).join(', '));
    res.json({data: saved});
  },
);

staffRoutes.get('/staff/docs', team, async (req, res) => {
  const status = ['draft', 'paying', 'signing', 'ready', 'failed'].includes(req.query.status) ? req.query.status : null;
  const docs = await Doc.find(status ? {status} : {status: {$ne: 'draft'}}, {
    no: 1,
    title: 1,
    status: 1,
    code: 1,
    stamp: 1,
    price: 1,
    reason: 1,
    paidAt: 1,
    readyAt: 1,
    createdAt: 1,
  })
    .sort({createdAt: -1})
    .limit(200)
    .lean();
  const counts = await Doc.aggregate([{$group: {_id: '$status', n: {$sum: 1}}}]);
  res.json({data: {docs, counts: Object.fromEntries(counts.map((c) => [c._id, c.n]))}});
});

staffRoutes.get('/staff/pros', team, async (req, res) => {
  const status = ['requested', 'approved', 'rejected', 'paused'].includes(req.query.status) ? req.query.status : null;
  const pros = await Pro.find(status ? {status} : {})
    .sort({updatedAt: -1})
    .limit(300)
    .lean();
  const counts = await ProClient.aggregate([
    {$match: {proId: {$in: pros.map((p) => p._id)}, status: 'active'}},
    {$group: {_id: '$proId', n: {$sum: 1}}},
  ]);
  const n = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  // What each one owes: daily bills not yet paid (open, being collected, or refused).
  const dues = await ProBill.aggregate([
    {$match: {proId: {$in: pros.map((p) => p._id)}, status: {$ne: 'paid'}}},
    {$group: {_id: '$proId', owed: {$sum: '$total'}, bills: {$sum: 1}}},
  ]);
  const owed = Object.fromEntries(dues.map((d) => [d._id, d.owed]));
  // Whether each one waiting still holds an issued Bharat ID (approving needs it); null when identity does not answer.
  const ids = await Promise.all(
    pros.map((p) => (p.status === 'requested' ? hasBharatId(p._id).catch(() => null) : undefined)),
  );
  res.json({data: pros.map((p, i) => ({...p, clients: n[p._id] ?? 0, owed: owed[p._id] ?? 0, bharatId: ids[i]}))});
});

// Which moves the team may make on a professional, from what it is now.
const PRO_MOVES = {requested: ['approved', 'rejected'], approved: ['paused'], paused: ['approved']};

staffRoutes.patch(
  '/staff/pros/:id',
  team,
  validate(
    z.object({status: z.enum(['approved', 'rejected', 'paused']), reason: z.string().trim().max(300).optional()}),
  ),
  async (req, res) => {
    const {status, reason} = req.body;
    const from = Object.keys(PRO_MOVES).filter((k) => PRO_MOVES[k].includes(status));
    if (status !== 'approved' && !reason) throw badInput('Say why, for them to read');
    if (status === 'approved' && !(await Pro.exists({_id: req.params.id, 'certificate.at': {$exists: true}})))
      throw conflict('NEEDS_CERTIFICATE', 'This professional has not given a registration certificate yet');
    if (status === 'approved' && !(await hasBharatId(req.params.id)))
      throw conflict('NEEDS_BHARAT_ID', 'This professional has no issued Bharat ID; it must be issued before approval');
    const pro = await Pro.findOneAndUpdate(
      {_id: req.params.id, status: {$in: from}},
      {$set: {status, reason, decidedBy: req.user.email, decidedAt: new Date()}},
      {new: true},
    );
    if (!pro) throw conflict('NOT_NOW', 'This professional cannot move to that now');
    clearStaffNotices(`black-pro-${pro._id}`);
    proNews(
      pro,
      {approved: 'Approved', rejected: 'Not approved', paused: 'Paused'}[status],
      reason ?? 'You can work for clients now.',
    );
    audit(req, `black.pro.${status}`, pro._id, reason);
    res.json({data: pro});
  },
);

/** The certificate a professional gave, for the team to check against the register; each look is audited. */
staffRoutes.get('/staff/pros/:id/certificate', team, async (req, res) => {
  const pro = await Pro.findById(req.params.id).select('+certificate.file').lean();
  if (!pro?.certificate?.file) throw notFound('No certificate');
  audit(req, 'black.pro.certificate', pro._id);
  res.set('Content-Type', pro.certificate.type);
  res.set('Content-Disposition', `inline; filename="${pro.certificate.name.replace(/[^\w.-]+/g, '_')}"`);
  res.send(await openFile(config.fileKey, pro.certificate.file));
});

staffRoutes.get('/staff/pro-bills', team, async (req, res) => {
  const status = ['open', 'collecting', 'paid', 'failed'].includes(req.query.status) ? req.query.status : null;
  const bills = await ProBill.find(status ? {status} : {})
    .sort({day: -1, no: -1})
    .limit(300)
    .lean();
  const names = Object.fromEntries(
    (await Pro.find({_id: {$in: [...new Set(bills.map((b) => b.proId))]}}, {name: 1}).lean()).map((p) => [
      p._id,
      p.name,
    ]),
  );
  res.json({data: bills.map((b) => ({...b, pro: names[b.proId] ?? '—'}))});
});

/** Returns filed from Pirento Black: kind, period, status, acknowledgement and price; never the figures filed. */
staffRoutes.get('/staff/filings', team, async (req, res) => {
  const status = ['consent', 'ready', 'paying', 'submitted', 'filed', 'failed'].includes(req.query.status)
    ? req.query.status
    : null;
  const list = await Filing.find(status ? {status} : {}, {
    kind: 1,
    period: 1,
    idNo: 1,
    status: 1,
    ack: 1,
    price: 1,
    form: 1,
    by: 1,
    reason: 1,
    createdAt: 1,
    filedAt: 1,
  })
    .sort({createdAt: -1})
    .limit(300)
    .lean();
  res.json({data: list});
});

staffRoutes.get('/staff/pros/:id/clients', team, async (req, res) => {
  if (!(await Pro.exists({_id: req.params.id}))) throw notFound('No such professional');
  const clients = await ProClient.find(
    {proId: req.params.id},
    {name: 1, type: 1, via: 1, status: 1, services: 1, createdAt: 1},
  ).lean();
  res.json({data: clients});
});
