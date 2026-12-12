// Admin → Numbers, the orders side: the order funnel, each staffer's work, and revenue from invoices (money roles only).
import {Router} from 'express';
import {ACCESS, canUse, requireAuth, requireRole} from '@pirento/shared/server';
import {Order} from '../models/Order.js';
import {Invoice} from '../models/Invoice.js';
import {customerNumbers} from '../lib/retention.js';

export const numbersRoutes = Router();
const DAY = 86_400_000;
const DAYS = [7, 30, 90, 365];

numbersRoutes.get('/staff/numbers', requireAuth, requireRole(...ACCESS.numbers), async (req, res) => {
  const days = DAYS.includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const since = new Date(Date.now() - days * DAY);
  const now = new Date();
  const [funnel, done, open, revenue, credits] = await Promise.all([
    // Of the orders placed in the window, how far each got.
    Order.aggregate([
      {$match: {createdAt: {$gte: since}}},
      {
        $group: {
          _id: null,
          placed: {$sum: 1},
          paid: {$sum: {$cond: [{$ifNull: ['$paidAt', false]}, 1, 0]}},
          completed: {$sum: {$cond: [{$eq: ['$status', 'completed']}, 1, 0]}},
          cancelled: {$sum: {$cond: [{$eq: ['$status', 'cancelled']}, 1, 0]}},
        },
      },
    ]),
    // Finished in the window, by who finished them, with the days from payment to done and how many were late.
    Order.aggregate([
      {$match: {status: 'completed', updatedAt: {$gte: since}, 'assignee.id': {$exists: true}}},
      {
        $group: {
          _id: '$assignee.email',
          completed: {$sum: 1},
          days: {$avg: {$divide: [{$subtract: ['$updatedAt', {$ifNull: ['$paidAt', '$createdAt']}]}, DAY]}},
          late: {$sum: {$cond: [{$gt: ['$updatedAt', {$ifNull: ['$dueAt', now]}]}, 1, 0]}},
        },
      },
    ]),
    Order.aggregate([
      {$match: {status: {$in: ['paid', 'in_progress']}, 'assignee.id': {$exists: true}}},
      {
        $group: {
          _id: '$assignee.email',
          open: {$sum: 1},
          overdue: {$sum: {$cond: [{$lt: [{$ifNull: ['$dueAt', now]}, now]}, 1, 0]}},
        },
      },
    ]),
    canUse(req, 'payments') &&
      Invoice.aggregate([
        {$match: {issuedAt: {$gte: since}, status: 'issued'}},
        {
          $group: {
            _id: '$product',
            invoices: {$sum: 1},
            total: {$sum: '$amounts.total'},
            tax: {$sum: {$add: ['$amounts.cgst', '$amounts.sgst', '$amounts.igst']}},
          },
        },
        {$sort: {total: -1}},
      ]),
    canUse(req, 'payments') &&
      Invoice.aggregate([
        {$match: {'creditNote.at': {$gte: since}}},
        {$group: {_id: null, count: {$sum: 1}, total: {$sum: '$amounts.total'}}},
      ]),
  ]);
  const team = {};
  for (const r of done)
    team[r._id] = {email: r._id, completed: r.completed, days: Math.round(r.days * 10) / 10, late: r.late};
  for (const r of open)
    team[r._id] = {...(team[r._id] ?? {email: r._id, completed: 0}), open: r.open, overdue: r.overdue};
  res.json({
    data: {
      days,
      funnel: funnel[0] ? {...funnel[0], _id: undefined} : {placed: 0, paid: 0, completed: 0, cancelled: 0},
      team: Object.values(team).sort((a, b) => b.completed - a.completed),
      // Only finance, superadmins and auditors see money.
      revenue: revenue
        ? {
            byProduct: revenue.map(({_id, ...r}) => ({product: _id, ...r})),
            credited: credits[0] ?? {count: 0, total: 0},
          }
        : null,
    },
  });
});

/** Customers (money roles): the last 12 months of issued invoices, grouped by person, then cohorts and pairs. */
numbersRoutes.get('/staff/numbers/customers', requireAuth, requireRole(...ACCESS.payments), async (_req, res) => {
  const since = new Date(Date.now() - 365 * DAY);
  // shortcut: one group per buyer in memory, fine to some hundred thousand buyers a year; then a nightly rollup.
  // First purchase ever (so an old customer returning is not counted as new), months and products in the last year.
  const inYear = (v) => ({$cond: [{$gte: ['$issuedAt', since]}, v, '$$REMOVE']});
  const buyers = await Invoice.aggregate([
    {$match: {status: 'issued', userId: {$exists: true}}},
    {
      $group: {
        _id: '$userId',
        first: {$min: '$issuedAt'},
        months: {$addToSet: inYear({$dateToString: {format: '%Y-%m', date: '$issuedAt', timezone: 'Asia/Kolkata'}})},
        products: {$addToSet: inYear('$product')},
      },
    },
    {$match: {'months.0': {$exists: true}}},
  ]).allowDiskUse(true);
  res.json({data: customerNumbers(buyers)});
});
