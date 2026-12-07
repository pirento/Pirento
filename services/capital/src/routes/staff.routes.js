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
import {MerchantMember} from '../models/MerchantMember.js';
import {Profile} from '../models/Profile.js';
import {Settings, settings} from '../models/Settings.js';

export const staffRoutes = Router();
// Collections staff work only the bills (the queue, notes, trying again); the rest of Capital's desk is ACCESS.capital.
const BILLS_WORK = /^\/(collections|bills)(\/|$)/;
staffRoutes.use('/staff', (req, res, next) =>
  requireRole(...(BILLS_WORK.test(req.path) ? ACCESS.collections : ACCESS.capital))(req, res, next),
);

const sum = (match) => Bill.aggregate([{$match: match}, {$group: {_id: null, n: {$sum: 1}, paise: {$sum: '$total'}}}]);

/** The numbers on the Capital desk; also what Pirento AI answers the team's questions from. */
export async function overview() {
  const [shops, insurance, open, paid, defaulted, fees, loans] = await Promise.all([
    Merchant.aggregate([{$group: {_id: '$status', n: {$sum: 1}}}]),
    Insurance.countDocuments({status: 'pending'}),
    sum({status: {$in: ['open', 'signed', 'collecting']}}),
    sum({status: 'paid'}),
    sum({status: 'defaulted'}),
    Bill.aggregate([{$match: {status: 'paid'}}, {$group: {_id: null, paise: {$sum: '$fee'}}}]),
    Loan.countDocuments({status: 'active'}),
  ]);
  return {
    lendingOn: config.lendingOn,
    shops: Object.fromEntries(shops.map((s) => [s._id, s.n])),
    insurancePending: insurance,
    agreements: await Agreement.countDocuments({status: 'signed', endsAt: {$gt: new Date()}}),
    open: open[0] ?? {n: 0, paise: 0},
    paid: paid[0] ?? {n: 0, paise: 0},
    defaulted: defaulted[0] ?? {n: 0, paise: 0},
    fees: fees[0]?.paise ?? 0,
    activeLoans: loans,
  };
}

staffRoutes.get('/staff/overview', async (_req, res) => res.json({data: await overview()}));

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
  const shops = await Merchant.find(filter).sort({createdAt: -1}).limit(200).lean();
  // Each shop's risk: how many of its bills ended in a default, so a shop whose customers keep defaulting shows.
  const counts = await Bill.aggregate([
    {$match: {merchantId: {$in: shops.map((m) => String(m._id))}, status: {$in: ['paid', 'defaulted']}}},
    {$group: {_id: '$merchantId', bills: {$sum: 1}, defaults: {$sum: {$cond: [{$ne: ['$defaultedAt', null]}, 1, 0]}}}},
  ]);
  const by = Object.fromEntries(counts.map((c) => [c._id, c]));
  res.json({
    data: shops.map((m) => {
      const c = by[String(m._id)] ?? {bills: 0, defaults: 0};
      return {...m, risk: {bills: c.bills, defaults: c.defaults, rate: c.bills ? c.defaults / c.bills : 0}};
    }),
  });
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
      if (
        !current.userId &&
        ((await Merchant.exists({userId: r.userId})) || (await MerchantMember.exists({userId: r.userId})))
      )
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
// ── Collections ────────────────────────────────────────────────────────────
const DAY = 86_400_000;

/** Bills to chase: due within 3 days, overdue or defaulted, oldest due first, with who to call and the notes so far. */
staffRoutes.get('/staff/collections', async (_req, res) => {
  const bills = await Bill.find({
    $or: [
      {status: {$in: ['open', 'signed', 'collecting']}, dueAt: {$lte: new Date(Date.now() + 3 * DAY)}},
      {status: 'defaulted'},
    ],
  })
    .sort({dueAt: 1})
    .limit(100)
    .lean();
  const people = Object.fromEntries(
    await Promise.all(
      [...new Set(bills.map((b) => b.customerId))].map(async (userId) => {
        const p = await callService(config.identityUrl, '/internal/capital-profile', {userId}).catch(() => ({}));
        return [userId, {name: p.name ?? '', mobile: p.mobile ?? '', bharatId: p.bharatId ?? ''}];
      }),
    ),
  );
  res.json({data: bills.map((b) => ({...b, customer: people[b.customerId]}))});
});

/** Days past due of every unpaid bill in four buckets (1–30, 31–60, 61–90, over 90): how many and how much. */
staffRoutes.get('/staff/collections/buckets', async (_req, res) => {
  const now = new Date();
  const rows = await Bill.aggregate([
    {$match: {status: {$in: ['open', 'signed', 'collecting', 'defaulted']}, dueAt: {$lt: now}}},
    {$project: {total: 1, dpd: {$ceil: {$divide: [{$subtract: [now, '$dueAt']}, DAY]}}}},
    {
      $bucket: {
        groupBy: '$dpd',
        boundaries: [0, 31, 61, 91],
        default: 91,
        output: {bills: {$sum: 1}, total: {$sum: '$total'}},
      },
    },
  ]);
  const of = Object.fromEntries(rows.map((r) => [r._id, r]));
  res.json({
    data: [
      ['1–30', 0],
      ['31–60', 31],
      ['61–90', 61],
      ['over 90', 91],
    ].map(([days, key]) => ({days, bills: of[key]?.bills ?? 0, total: of[key]?.total ?? 0})),
  });
});

/** Pirento AI's call script for one bill: what to say, how they can pay, what to write down. Never sent to them. */
staffRoutes.post('/staff/bills/:id/ai-script', async (req, res) => {
  const bill = isId(req.params.id) && (await Bill.findById(req.params.id).lean());
  if (!bill) throw notFound('Bill not found');
  const person = await callService(config.identityUrl, '/internal/capital-profile', {userId: bill.customerId}).catch(
    () => ({}),
  );
  const out = await callService(
    config.aiUrl,
    '/internal/jobs/collectionScript',
    {
      input: {
        firstName: String(person.name ?? '').split(' ')[0],
        billNo: bill.no,
        amountRupees: bill.total / 100,
        dueOn: bill.dueAt.toISOString().slice(0, 10),
        status: bill.status,
        daysLate: Math.max(0, Math.floor((Date.now() - bill.dueAt) / DAY)),
        notes: (bill.notes ?? []).slice(-5).map((n) => n.text),
      },
    },
    {timeoutMs: 90_000},
  );
  audit(req, 'capital.ai-script', `#${bill.no}`);
  res.json({data: out});
});

/** A note from a collection call (what was said, a promised date). */
staffRoutes.post(
  '/staff/bills/:id/notes',
  validate(z.object({text: z.string().trim().min(2).max(500)})),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Bill not found');
    const bill = await Bill.findByIdAndUpdate(
      req.params.id,
      {$push: {notes: {by: req.user.email, text: req.body.text, at: new Date()}}},
      {new: true},
    ).lean();
    if (!bill) throw notFound('Bill not found');
    audit(req, 'capital.bill.note', bill.no);
    res.json({data: bill.notes});
  },
);

/**
 * The last 12 months: what was billed, collected and defaulted, the fees, and the rates. A shop bill counts in its
 * month; a P2P repayment in the month it was due (India time).
 */
staffRoutes.get('/staff/monthly', async (_req, res) => {
  const since = new Date(Date.now() - 366 * DAY);
  const rows = await Bill.aggregate([
    {$match: {dueAt: {$gte: since}}},
    {
      $group: {
        _id: {$ifNull: ['$month', {$dateToString: {format: '%Y-%m', date: '$dueAt', timezone: 'Asia/Kolkata'}}]},
        billed: {$sum: '$total'},
        collected: {$sum: {$cond: [{$eq: ['$status', 'paid']}, '$total', 0]}},
        defaulted: {$sum: {$cond: [{$ne: [{$ifNull: ['$defaultedAt', null]}, null]}, '$total', 0]}},
        fees: {$sum: {$cond: [{$eq: ['$status', 'paid']}, '$fee', 0]}},
        bills: {$sum: 1},
      },
    },
    {$sort: {_id: -1}},
  ]);
  res.json({
    data: rows.map((r) => ({
      month: r._id,
      ...r,
      collectionRate: r.billed ? r.collected / r.billed : 0,
      defaultRate: r.billed ? r.defaulted / r.billed : 0,
    })),
  });
});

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
      maxEntriesPerDay: z.number().int().min(1).max(200),
      maxShopsPerDay: z.number().int().min(1).max(50),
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
