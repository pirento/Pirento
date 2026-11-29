// The team's side of Pirento Capital: shops to approve or pause, people's profiles, bills and defaults, insurance
// to check, and the settings (fees and limits, finance and superadmins only). Every change is audited.
import {Router} from 'express';
import {z} from 'zod';
import {
  ACCESS,
  audit,
  callService,
  badInput,
  clearStaffNotices,
  conflict,
  isId,
  notFound,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {collectOne} from '../lib/collect.js';
import {tokenized} from '../lib/lookup.js';
import {businessAccess, merchantDecided} from '../lib/notices.js';
import {Bill} from '../models/Bill.js';
import {Agreement} from '../models/Agreement.js';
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
    Insurance.countDocuments({status: 'pending'}),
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
      insurancePending: insurance,
      agreements: await Agreement.countDocuments({status: 'signed', endsAt: {$gt: new Date()}}),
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

// Each action moves a business one step from where it stands: approving a request invites the owner, approving a
// live review puts it live, approving a paused business brings it back.
const MOVES = {
  approve: {requested: 'invited', live_review: 'approved', paused: 'approved'},
  reject: {requested: 'rejected', live_review: 'rejected'},
  pause: {approved: 'paused'},
};

/** Approving a request: the owner's account (found or made by the request's email) and a sign-in link to the console. */
async function invite(m) {
  const {userId} = m.userId
    ? {userId: m.userId}
    : await callService(config.authUrl, '/internal/account-for', {email: m.email, name: m.contactName});
  const sent = await callService(config.authUrl, '/internal/continue-link', {
    userId,
    phone: `+91${m.phone}`,
    brand: 'Pirento Capital for Business',
    label: m.legalName.slice(0, 80),
    note: 'Your request is approved. Use this link to open your business dashboard, add your Bharat ID and go live. The dashboard link and your details come in a separate email.',
    next: '/capital/business/dashboard',
  });
  return {userId, sent};
}

staffRoutes.patch(
  '/staff/merchants/:id',
  validate(z.object({action: z.enum(['approve', 'reject', 'pause']), reason: z.string().trim().max(300).default('')})),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Business not found');
    const {action, reason} = req.body;
    if (action !== 'approve' && !reason) throw badInput('Say why');
    const current = await Merchant.findById(req.params.id).lean();
    const to = current && MOVES[action][current.status];
    if (!to) throw conflict('CHANGED', 'This business is not in a state for that');
    let extra = {};
    let sent;
    if (to === 'invited') {
      // An account that already runs another business cannot take this one.
      const r = await invite(current);
      if (!current.userId && (await Merchant.exists({userId: r.userId})))
        throw conflict('ACCOUNT_HAS_BUSINESS', 'The account with this email already runs a business on Capital');
      extra = {userId: r.userId, invitedAt: new Date()};
      sent = r.sent;
    }
    const m = await Merchant.findOneAndUpdate(
      {_id: current._id, status: current.status},
      {$set: {status: to, reason, decidedAt: new Date(), ...extra}},
      {new: true},
    );
    if (!m) throw conflict('CHANGED', 'This business was just changed. Look again.');
    audit(req, `capital.merchant.${action}`, m._id, `${current.status} → ${to}${reason ? `: ${reason}` : ''}`);
    clearStaffNotices(`capital-merchant-${m._id}`);
    if (to === 'invited') businessAccess(m, 'invited');
    else if (to === 'approved' && current.status === 'live_review') businessAccess(m, 'live');
    else merchantDecided(m);
    // Off production the sign-in link comes back, so tests and the team can follow it.
    res.json({data: {...m.toObject(), ...(sent?.devLink && {devLink: sent.devLink})}});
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

/** Policies bought through Capital, newest first: pending ones are the insurer not having answered yet. */
staffRoutes.get('/staff/insurance', async (req, res) => {
  const status = ['pending', 'active', 'failed'].includes(req.query.status) ? req.query.status : 'active';
  res.json({data: await Insurance.find({status}).sort({createdAt: -1}).limit(200).lean()});
});

/** Agreements in force and waiting for eSign. */
staffRoutes.get('/staff/agreements', async (req, res) => {
  const status = req.query.status === 'requested' ? 'requested' : 'signed';
  res.json({data: await Agreement.find({status}, {sign: 0}).sort({updatedAt: -1}).limit(200).lean()});
});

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
      agreementFee: paise,
      aadhaarAbove: paise,
      basicLimit: paise,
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
