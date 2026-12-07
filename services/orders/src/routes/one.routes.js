// Admin → Partners for Pirento One selling: the settings (TDS, levels, bookings a day), the leaderboard with each
// member's clients and flags, and the TDS report for the financial year (finance only, with the PAN opened).
import {Router} from 'express';
import {z} from 'zod';
import {ONE_LINES, levelOf} from '@pirento/shared';
import {
  ACCESS,
  audit,
  conflict,
  decrypt,
  lastIndiaMonth,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {memberRemoved, memberRestored} from '../lib/notices.js';
import {Client} from '../models/Client.js';
import {OneSettings, readOneSettings} from '../models/OneSettings.js';
import {Order} from '../models/Order.js';
import {Partner} from '../models/Partner.js';
import {SaleCommission} from '../models/SaleCommission.js';

export const oneRoutes = Router();
oneRoutes.use('/staff/one', requireAuth);

oneRoutes.get('/staff/one/settings', requireRole(...ACCESS.partners), async (_req, res) => {
  res.json({data: {...(await readOneSettings()), lines: ONE_LINES}});
});

const settingsBody = z.object({
  tds: z.object({on: z.boolean(), pct: z.number().min(0).max(30), noPanPct: z.number().min(0).max(40)}),
  levels: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(30),
        minSales: z.number().int().min(0).max(100_000_000), // rupees
        bonusPct: z.number().min(0).max(10),
      }),
    )
    .max(5),
  bookingsPerDay: z.number().int().min(1).max(200),
});

/** Money rules: finance or a superadmin. Levels apply from now on; commissions already fixed keep their rate. */
oneRoutes.put('/staff/one/settings', requireRole(...ACCESS.payments), validate(settingsBody), async (req, res) => {
  const levels = req.body.levels
    .map((l) => ({...l, minSales: l.minSales * 100}))
    .sort((a, b) => a.minSales - b.minSales);
  const saved = await OneSettings.findByIdAndUpdate(
    'one',
    {$set: {tds: req.body.tds, levels, bookingsPerDay: req.body.bookingsPerDay}},
    {new: true, upsert: true, setDefaultsOnInsert: true},
  ).lean();
  audit(
    req,
    'one.settings',
    'Pirento One',
    `TDS ${req.body.tds.on ? `${req.body.tds.pct}%/${req.body.tds.noPanPct}%` : 'off'} · ${levels.length} levels · ${req.body.bookingsPerDay} bookings a day`,
  );
  res.json({data: saved});
});

/** Members ranked by last month's sales: clients, sales, level, earned and held, and clients from the member's browser. */
oneRoutes.get('/staff/one/leaderboard', requireRole(...ACCESS.partners), async (_req, res) => {
  const {from, to} = lastIndiaMonth();
  const range = {$gte: new Date(from), $lt: new Date(to)};
  const [settings, partners, clients, orderSales, saleRows] = await Promise.all([
    readOneSettings(),
    Partner.find({}, {userId: 1, code: 1, 'plan.name': 1, 'pan.last4': 1, trained: 1, removed: 1}).lean(),
    Client.aggregate([
      {$match: {until: {$gt: new Date()}}},
      {$group: {_id: '$partnerUserId', n: {$sum: 1}, same: {$sum: {$cond: ['$sameDevice', 1, 0]}}}},
    ]),
    Order.aggregate([
      {$match: {'commission.at': range}},
      {$group: {_id: '$commission.userId', sales: {$sum: '$amount'}}},
    ]),
    SaleCommission.aggregate([
      {
        $group: {
          _id: '$userId',
          sales: {
            $sum: {
              $cond: [
                {
                  $and: [
                    {$ne: ['$status', 'void']},
                    {$gte: ['$createdAt', new Date(from)]},
                    {$lt: ['$createdAt', new Date(to)]},
                  ],
                },
                '$sale',
                0,
              ],
            },
          },
          paid: {$sum: {$cond: [{$eq: ['$status', 'paid']}, '$amount', 0]}},
          held: {$sum: {$cond: [{$in: ['$status', ['held', 'paying']]}, '$amount', 0]}},
        },
      },
    ]),
  ]);
  const by = (rows) => new Map(rows.map((r) => [r._id, r]));
  const [c, o, s] = [by(clients), by(orderSales), by(saleRows)];
  const rows = partners
    .map((p) => {
      const sales = (o.get(p.userId)?.sales ?? 0) + (s.get(p.userId)?.sales ?? 0);
      return {
        userId: p.userId,
        code: p.code,
        removed: p.removed?.at ? {at: p.removed.at, reason: p.removed.reason} : null,
        plan: p.plan?.name ?? null,
        pan: Boolean(p.pan?.last4),
        trained: p.trained?.length ?? 0,
        clients: c.get(p.userId)?.n ?? 0,
        sameDevice: c.get(p.userId)?.same ?? 0,
        lastMonthSales: sales,
        level: levelOf(settings.levels, sales)?.name ?? null,
        salePaid: s.get(p.userId)?.paid ?? 0,
        saleHeld: s.get(p.userId)?.held ?? 0,
      };
    })
    .sort((a, b) => b.lastMonthSales - a.lastMonthSales);
  res.json({data: {month: lastIndiaMonth().month, rows: rows.slice(0, 300)}});
});

/**
 * The team takes a member off Pirento One (fraud, misselling) or puts them back. Off: no new clients, bookings, plans
 * or commission, and their certificate shows as no longer valid. Each move is one conditional update, told and audited.
 */
const memberCode = (req) => String(req.params.code).toUpperCase();

oneRoutes.post(
  '/staff/one/members/:code/remove',
  requireRole(...ACCESS.partners),
  validate(z.object({reason: z.string().trim().min(3).max(300)})),
  async (req, res) => {
    const partner = await Partner.findOneAndUpdate(
      {code: memberCode(req), 'removed.at': null},
      {$set: {removed: {at: new Date(), reason: req.body.reason, by: req.user.sub}}},
      {new: true},
    ).lean();
    if (!partner) throw conflict('NOT_ACTIVE', 'No member with this code, or already taken off');
    audit(req, 'one.member_remove', partner.code, req.body.reason);
    memberRemoved(partner);
    res.json({data: {code: partner.code, removed: partner.removed}});
  },
);

oneRoutes.post('/staff/one/members/:code/restore', requireRole(...ACCESS.partners), async (req, res) => {
  const partner = await Partner.findOneAndUpdate(
    {code: memberCode(req), 'removed.at': {$ne: null}},
    {$unset: {removed: 1}},
    {new: true},
  ).lean();
  if (!partner) throw conflict('NOT_REMOVED', 'No member with this code was taken off');
  audit(req, 'one.member_restore', partner.code);
  memberRestored(partner);
  res.json({data: {code: partner.code, removed: null}});
});

/**
 * TDS kept on commissions in one financial year (?fy=2026: April 2026 to March 2027), per member with the PAN they
 * gave, for the 194H return. ?format=csv downloads it.
 */
oneRoutes.get('/staff/one/tds', requireRole(...ACCESS.payments), async (req, res) => {
  const fy = Number(req.query.fy) || new Date(Date.now() + 330 * 60_000 - 90 * 86_400_000).getUTCFullYear();
  const from = new Date(`${fy}-04-01T00:00:00+05:30`);
  const to = new Date(`${fy + 1}-04-01T00:00:00+05:30`);
  const [orders, sales] = await Promise.all([
    Order.aggregate([
      {$match: {'commission.paid': true, 'commission.at': {$gte: from, $lt: to}}},
      {
        $group: {
          _id: '$commission.userId',
          gross: {$sum: '$commission.amount'},
          tds: {$sum: {$ifNull: ['$commission.tds', 0]}},
        },
      },
    ]),
    SaleCommission.aggregate([
      {$match: {status: 'paid', paidAt: {$gte: from, $lt: to}}},
      {$group: {_id: '$userId', gross: {$sum: '$amount'}, tds: {$sum: '$tds'}}},
    ]),
  ]);
  const totals = new Map();
  for (const r of [...orders, ...sales]) {
    const t = totals.get(r._id) ?? {gross: 0, tds: 0};
    totals.set(r._id, {gross: t.gross + r.gross, tds: t.tds + r.tds});
  }
  const partners = await Partner.find({userId: {$in: [...totals.keys()]}}, {userId: 1, code: 1, pan: 1}).lean();
  const rows = partners.map((p) => {
    let pan = '';
    try {
      const sealed = p.pan?.sealed;
      // Read back from Mongo the sealed parts are BSON Binary, not Buffers.
      const buf = (b) => Buffer.from(b.buffer ?? b);
      pan = sealed
        ? decrypt(config.fileKey, {iv: buf(sealed.iv), tag: buf(sealed.tag), data: buf(sealed.data)}).toString()
        : '';
    } catch {
      pan = 'unreadable';
    }
    return {userId: p.userId, code: p.code, name: p.pan?.name ?? '', pan, ...totals.get(p.userId)};
  });
  audit(req, 'one.tds_report', `FY ${fy}-${String(fy + 1).slice(2)}`, `${rows.length} members`);
  if (req.query.format === 'csv') {
    const cell = (v) => `"${String(v).replaceAll('"', '""')}"`;
    const lines = [
      ['Member code', 'Name on PAN', 'PAN', 'Commission (₹)', 'TDS (₹)'],
      ...rows.map((r) => [r.code, r.name, r.pan, (r.gross / 100).toFixed(2), (r.tds / 100).toFixed(2)]),
    ];
    res.type('text/csv').attachment(`pirento-one-tds-${fy}.csv`);
    return res.send(lines.map((l) => l.map(cell).join(',')).join('\n'));
  }
  res.json({data: {fy, rows}});
});
