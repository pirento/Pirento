// The team's queue. Default: tickets waiting on us, oldest first.
import {Router} from 'express';
import {ACCESS, HANDS_OUT_WORK, productScope, requireRole, searchFilter} from '@pirento/shared/server';
import {PRIORITIES, TICKET_STATUSES, Ticket} from '../models/Ticket.js';
import {FIRST_REPLY_HOURS, PRODUCTS} from '@pirento/shared';

export const staffRoutes = Router();

staffRoutes.get('/staff/queue', requireRole(...ACCESS.support), async (req, res) => {
  // A search (?q=10000029, an email, words of the subject) looks across every status unless one is asked for.
  const search = searchFilter(req.query.q, 'ticketNo', ['email', 'subject']);
  const asked = TICKET_STATUSES.includes(req.query.status) ? req.query.status : null;
  const filter = asked ? {status: asked} : search ? {} : {status: 'open'};
  if (search) filter.$and = [search];
  if (req.query.mine === '1') filter['assignee.id'] = req.user.sub;
  // Everyone but a superadmin or team lead sees their own tickets and the ones nobody has taken yet.
  else if (!HANDS_OUT_WORK.includes(req.user.role))
    filter.$or = [{'assignee.id': req.user.sub}, {'assignee.id': {$exists: false}}];
  // Staff kept to some products see those products' tickets; account questions go to the rest of the team.
  const scope = productScope(req);
  if (scope) filter.product = {$in: scope};
  // One product's tickets, inside the scope: ?product=legal, or ?product=none for account questions.
  const product = req.query.product;
  // `null` matches tickets with no product; a scoped staffer has no account questions to see.
  if (product === 'none') filter.product = scope ? {$in: []} : null;
  else if (PRODUCTS.some((p) => p.slug === product) && (!scope || scope.includes(product))) filter.product = product;
  // Late: still owed a first answer past its priority's target.
  if (req.query.late === '1') {
    const now = Date.now();
    filter.status = 'open';
    filter.$and = [
      ...(filter.$and ?? []),
      {firstReplyAt: null},
      {
        $or: Object.entries(FIRST_REPLY_HOURS).map(([priority, h]) => ({
          priority,
          createdAt: {$lte: new Date(now - h * 3_600_000)},
        })),
      },
    ];
  }
  if (req.query.count === '1') return res.json({data: {count: await Ticket.countDocuments(filter)}}); // the sidebar's number
  // High priority first, then the longest waiting. Ranked in the database so the 200 cap never hides a new urgent one.
  const tickets = await Ticket.aggregate([
    {$match: filter},
    {$addFields: {rank: {$indexOfArray: [PRIORITIES, {$ifNull: ['$priority', 'medium']}]}}},
    {$sort: {rank: -1, updatedAt: 1}},
    {$limit: 200},
    {$project: {messages: 0, notes: 0, rank: 0}},
  ]);
  res.json({data: tickets});
});

/** Every ticket with one subject, any status: the Capital waitlist is kept this way. */
staffRoutes.get('/staff/subject', requireRole(...ACCESS.support), async (req, res) => {
  const subject = String(req.query.q ?? '').slice(0, 120);
  res.json({data: await Ticket.find({subject}, {notes: 0}).sort({createdAt: -1}).limit(500)});
});

const DAY = 86_400_000;
/** Admin → Numbers, the support side: tickets each staffer closed, their ratings, and the latest low ones. */
staffRoutes.get('/staff/numbers', requireRole(...ACCESS.numbers), async (req, res) => {
  const days = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const since = new Date(Date.now() - days * DAY);
  const due = {
    $add: [
      '$createdAt',
      {
        $multiply: [
          3_600_000,
          {
            $switch: {
              branches: Object.entries(FIRST_REPLY_HOURS).map(([p, h]) => ({case: {$eq: ['$priority', p]}, then: h})),
              default: FIRST_REPLY_HOURS.medium,
            },
          },
        ],
      },
    ],
  };
  const [team, low, [first] = []] = await Promise.all([
    Ticket.aggregate([
      {$match: {status: 'closed', updatedAt: {$gte: since}}},
      {
        $group: {
          _id: {$ifNull: ['$assignee.email', null]},
          closed: {$sum: 1},
          rated: {$sum: {$cond: [{$ifNull: ['$rating.stars', false]}, 1, 0]}},
          stars: {$avg: '$rating.stars'},
        },
      },
      {$sort: {closed: -1}},
    ]),
    Ticket.find({'rating.stars': {$lte: 2}, 'rating.at': {$gte: since}}, {ticketNo: 1, rating: 1, 'assignee.email': 1})
      .sort({'rating.at': -1})
      .limit(10)
      .lean(),
    // First answers on tickets opened in the window: within the target, past it, and still owed past it.
    Ticket.aggregate([
      {$match: {createdAt: {$gte: since}}},
      {$addFields: {due}},
      {
        $group: {
          _id: null,
          opened: {$sum: 1},
          met: {
            $sum: {$cond: [{$and: [{$ifNull: ['$firstReplyAt', false]}, {$lte: ['$firstReplyAt', '$due']}]}, 1, 0]},
          },
          missed: {
            $sum: {$cond: [{$and: [{$ifNull: ['$firstReplyAt', false]}, {$gt: ['$firstReplyAt', '$due']}]}, 1, 0]},
          },
          late: {
            $sum: {
              $cond: [
                {
                  $and: [
                    {$eq: ['$status', 'open']},
                    {$not: [{$ifNull: ['$firstReplyAt', false]}]},
                    {$gt: ['$$NOW', '$due']},
                  ],
                },
                1,
                0,
              ],
            },
          },
          hours: {$avg: {$divide: [{$subtract: ['$firstReplyAt', '$createdAt']}, 3_600_000]}},
        },
      },
    ]),
  ]);
  res.json({
    data: {
      days,
      team: team.map((r) => ({
        email: r._id,
        closed: r.closed,
        rated: r.rated,
        stars: r.stars && Math.round(r.stars * 10) / 10,
      })),
      firstReply: {
        opened: first?.opened ?? 0,
        met: first?.met ?? 0,
        missed: first?.missed ?? 0,
        late: first?.late ?? 0,
        hours: first?.hours == null ? null : Math.round(first.hours * 10) / 10,
        targets: FIRST_REPLY_HOURS,
      },
      low: low.map((t) => ({ticketNo: t.ticketNo, assignee: t.assignee?.email, ...t.rating})),
    },
  });
});
