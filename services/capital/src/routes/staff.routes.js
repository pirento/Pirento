// The team's side of Pirento Capital: shops to approve or pause, people's profiles, bills and defaults, insurance
// to check, and the settings (fees and limits, finance and superadmins only). Every change is audited.
import {Router} from 'express';
import {z} from 'zod';
import {
  ACCESS,
  audit,
  badInput,
  clearStaffNotices,
  conflict,
  isId,
  notFound,
  openFile,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {collectOne} from '../lib/collect.js';
import {tokenized} from '../lib/lookup.js';
import {merchantDecided} from '../lib/notices.js';
import {Bill} from '../models/Bill.js';
import {Insurance} from '../models/Insurance.js';
import {Loan} from '../models/Loan.js';
import {Merchant} from '../models/Merchant.js';
import {Profile} from '../models/Profile.js';
import {Settings, settings} from '../models/Settings.js';

export const staffRoutes = Router();
staffRoutes.use('/staff', requireRole(...ACCESS.capital));

const sum = (match) => Bill.aggregate([{$match: match}, {$group: {_id: null, n: {$sum: 1}, paise: {$sum: '$total'}}}]);

staffRoutes.get('/staff/overview', async (_req, res) => {
  const [shops, insurance, open, paid, defaulted, fees, loans] = await Promise.all([
    Merchant.aggregate([{$group: {_id: '$status', n: {$sum: 1}}}]),
    Insurance.countDocuments({status: 'submitted'}),
    sum({status: {$in: ['open', 'signed', 'collecting']}}),
    sum({status: 'paid'}),
    sum({status: 'defaulted'}),
    Bill.aggregate([{$match: {status: 'paid'}}, {$group: {_id: null, paise: {$sum: '$fee'}}}]),
    Loan.countDocuments({status: 'active'}),
  ]);
  res.json({
    data: {
      lendingOn: config.lendingOn,
      shops: Object.fromEntries(shops.map((s) => [s._id, s.n])),
      insuranceToCheck: insurance,
      open: open[0] ?? {n: 0, paise: 0},
      paid: paid[0] ?? {n: 0, paise: 0},
      defaulted: defaulted[0] ?? {n: 0, paise: 0},
      fees: fees[0]?.paise ?? 0,
      activeLoans: loans,
    },
  });
});

staffRoutes.get('/staff/merchants', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const filter = {
    ...(req.query.status && {status: String(req.query.status)}),
    ...(q && {
      $or: ['shopName', 'legalName', 'gstin'].map((f) => ({
        [f]: {$regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i'},
      })),
    }),
  };
  res.json({data: await Merchant.find(filter).sort({createdAt: -1}).limit(200).lean()});
});

const MOVES = {
  approve: [['requested', 'paused'], 'approved'],
  reject: [['requested'], 'rejected'],
  pause: [['approved'], 'paused'],
};

staffRoutes.patch(
  '/staff/merchants/:id',
  validate(z.object({action: z.enum(['approve', 'reject', 'pause']), reason: z.string().trim().max(300).default('')})),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Shop not found');
    const {action, reason} = req.body;
    if (action !== 'approve' && !reason) throw badInput('Say why');
    const [from, to] = MOVES[action];
    const m = await Merchant.findOneAndUpdate(
      {_id: req.params.id, status: {$in: from}},
      {$set: {status: to, reason, decidedAt: new Date()}},
      {new: true},
    );
    if (!m) throw conflict('CHANGED', 'This shop is not in a state for that');
    audit(req, `capital.merchant.${action}`, m._id, reason);
    clearStaffNotices(`capital-merchant-${m._id}`);
    merchantDecided(m);
    res.json({data: m});
  },
);

/** A person's profile as the team sees it: the same tokenized view a shop gets, plus their bills. */
staffRoutes.get('/staff/profiles/:userId', async (req, res) => {
  const userId = String(req.params.userId).slice(0, 40);
  const [view, bills] = await Promise.all([
    tokenized(userId),
    Bill.find({customerId: userId}).sort({createdAt: -1}).limit(50).lean(),
  ]);
  res.json({data: {...view, bills}});
});

staffRoutes.get('/staff/profiles', async (_req, res) => {
  res.json({
    data: await Profile.find({}, {userId: 1, score: 1, stage: 1, limit: 1, used: 1, lastDefault: 1})
      .sort({updatedAt: -1})
      .limit(200)
      .lean(),
  });
});

staffRoutes.get('/staff/bills', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const filter = {...(req.query.status && {status: String(req.query.status)}), ...(/^\d+$/.test(q) && {no: Number(q)})};
  res.json({data: await Bill.find(filter).sort({dueAt: -1}).limit(200).lean()});
});

/** Tries a bill again now (after the customer says they added money). */
staffRoutes.post('/staff/bills/:id/collect', async (req, res) => {
  const bill = isId(req.params.id) && (await Bill.findById(req.params.id).lean());
  if (!bill) throw notFound('Bill not found');
  const result = await collectOne(bill);
  audit(req, 'capital.bill.collect', bill.no, result);
  res.json({data: {result}});
});

staffRoutes.get('/staff/insurance', async (req, res) => {
  res.json({
    data: await Insurance.find({status: String(req.query.status ?? 'submitted')}, {file: 0})
      .sort({createdAt: 1})
      .limit(200)
      .lean(),
  });
});

staffRoutes.get('/staff/insurance/:id/file', async (req, res) => {
  const doc = isId(req.params.id) && (await Insurance.findById(req.params.id).lean());
  if (!doc?.file) throw notFound('No document');
  audit(req, 'capital.insurance.open', doc._id);
  res
    .set({'content-type': doc.file.mimeType, 'cache-control': 'no-store'})
    .send(await openFile(config.fileKey, doc.file));
});

staffRoutes.patch(
  '/staff/insurance/:id',
  validate(z.object({decision: z.enum(['verified', 'rejected']), reason: z.string().trim().max(300).default('')})),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Policy not found');
    if (req.body.decision === 'rejected' && !req.body.reason) throw badInput('Say why');
    const doc = await Insurance.findOneAndUpdate(
      {_id: req.params.id, status: 'submitted'},
      {$set: {status: req.body.decision, reason: req.body.reason}},
      {new: true, projection: {file: 0}},
    );
    if (!doc) throw conflict('CHANGED', 'This policy was already checked');
    audit(req, `capital.insurance.${req.body.decision}`, doc._id, req.body.reason);
    res.json({data: doc});
  },
);

staffRoutes.get('/staff/settings', async (_req, res) => res.json({data: await settings()}));

const paise = z.number().int().min(0).max(1_000_000_000);
staffRoutes.put(
  '/staff/settings',
  requireRole(...ACCESS.capitalSettings),
  validate(
    z.object({
      feeBps: z.number().int().min(0).max(1000),
      flatFee: paise,
      graceDays: z.number().int().min(3).max(5),
      esignAbove: paise,
      insuranceAbove: paise,
      defaultAfterDays: z.number().int().min(1).max(90),
      maxLimit: paise,
      stageLimits: z.array(paise).length(5),
    }),
  ),
  async (req, res) => {
    const doc = await Settings.findOneAndUpdate({_id: 'settings'}, {$set: req.body}, {upsert: true, new: true}).lean();
    audit(req, 'capital.settings', 'settings', JSON.stringify(req.body));
    res.json({data: doc});
  },
);
