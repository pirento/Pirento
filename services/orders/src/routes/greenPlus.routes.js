// Pirento Green beyond the sponsorship: public drive pages, the map of planting sites, the page of someone trees
// were planted for, team pages; a person's monthly trees, planting days, teams and yearly report; and the team's
// survival checks, drive details (partner, outside audit) and planting days.
import crypto from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {
  GREEN_PLUS,
  TEAM_CODE,
  TEAM_KINDS,
  checkProblem,
  cleanCode,
  financialYear,
  greenCertNo,
  pointOf,
} from '@pirento/shared';
import {
  ACCESS,
  audit,
  badInput,
  cached,
  conflict,
  isId,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {liveService} from '../lib/catalog.js';
import {
  PAID_GREEN,
  PLANTED,
  driveName,
  driveRecord,
  dueChecks,
  giftView,
  planService,
  survival,
} from '../lib/greenPlus.js';
import {findAccessible} from '../lib/orders.js';
import {eventCancelled, greenChecked} from '../lib/notices.js';
import {GreenDrive} from '../models/GreenDrive.js';
import {GreenEvent} from '../models/GreenEvent.js';
import {GreenMember} from '../models/GreenMember.js';
import {GreenPlan} from '../models/GreenPlan.js';
import {GreenSeat} from '../models/GreenSeat.js';
import {GreenTeam} from '../models/GreenTeam.js';
import {Order} from '../models/Order.js';
import {OrderFile} from '../models/OrderFile.js';

export const greenPlusRoutes = Router();
const staff = [requireAuth, requireRole(...ACCESS.orders)];
const driveInfo = (row) => ({partner: row?.partner || null, about: row?.about || null, audit: row?.audit ?? null});

// ── Public ──

/** One drive's page: what the team wrote about it and its record. Never a person or an amount. */
greenPlusRoutes.get('/green/drives/:slug', async (req, res) => {
  const service = await liveService(req.params.slug);
  if (!service || service.product !== 'green') throw notFound('No Pirento Green drive has this name');
  const data = await cached(`green:drive:${service.slug}`, 300, async () => ({
    ...driveInfo(await GreenDrive.findById(service.slug).lean()),
    ...(await driveRecord(service.slug)),
  }));
  res.json({data: {slug: service.slug, name: driveName(service.name), price: service.price, ...data}});
});

/** Every planting site with a point on the map, trees summed per site and drive. */
greenPlusRoutes.get('/green/map', async (_req, res) => {
  const data = await cached('green:map', 300, async () => {
    const orders = await Order.find(
      {...PAID_GREEN, ...PLANTED, 'fulfilment.lat': {$exists: true}},
      {serviceSlug: 1, serviceName: 1, quantity: 1, fulfilment: 1},
    ).lean();
    const sites = new Map();
    for (const o of orders) {
      const point = pointOf(o.fulfilment);
      if (!point) continue;
      const key = `${o.serviceSlug}|${o.fulfilment.site}`;
      const s = sites.get(key) ?? {
        slug: o.serviceSlug,
        drive: driveName(o.serviceName),
        site: o.fulfilment.site,
        point,
        trees: 0,
      };
      s.trees += o.quantity;
      sites.set(key, s);
    }
    return [...sites.values()].sort((a, b) => b.trees - a.trees);
  });
  res.json({data});
});

/** The page of the person trees were planted for (the link in their SMS, or shared by the giver). */
greenPlusRoutes.get('/green/gift/:token', async (req, res) => {
  const view = await giftView(req.params.token);
  if (!view) throw notFound('This page is not here. Ask the person who planted the trees for the link.');
  res.json({data: view});
});

/** Trees and survival over a team's members, never who planted what. */
async function teamTotals(teamId) {
  const userIds = await GreenMember.distinct('userId', {teamId});
  const orders = await Order.find(
    {...PAID_GREEN, userId: {$in: userIds}},
    {quantity: 1, serviceSlug: 1, serviceName: 1, fulfilment: 1, checks: 1},
  ).lean();
  const planted = orders.filter((o) => o.fulfilment?.site);
  const drives = new Map();
  for (const o of orders) drives.set(o.serviceSlug, driveName(o.serviceName));
  return {
    members: userIds.length,
    trees: orders.reduce((n, o) => n + o.quantity, 0),
    planted: planted.reduce((n, o) => n + o.quantity, 0),
    survival: survival(planted),
    drives: [...drives.entries()].map(([slug, name]) => ({slug, name})),
  };
}

greenPlusRoutes.get('/green/teams/:code', async (req, res) => {
  const team = await GreenTeam.findOne({code: cleanCode(req.params.code), public: true}).lean();
  if (!team) throw notFound('No public Pirento Green team has this code');
  const data = await cached(`green:team:${team._id}`, 300, () => teamTotals(String(team._id)));
  res.json({data: {name: team.name, kind: team.kind, since: team.createdAt, ...data}});
});

// ── The customer ──

greenPlusRoutes.use(['/green/plan', '/green/events', '/green/teams', '/green/report'], requireAuth);

greenPlusRoutes.get('/green/plan', async (req, res) => {
  res.json({data: await GreenPlan.findOne({userId: req.user.sub}).sort({active: -1, createdAt: -1}).lean()});
});

/** Starts (or changes) a person's monthly trees: the first month is paid within the hour, from the wallet. */
greenPlusRoutes.post(
  '/green/plan',
  validate(
    z.object({
      slug: z.string().max(80),
      trees: z.number().int().min(1).max(GREEN_PLUS.planMaxTrees),
      intake: z.record(z.string(), z.string()).default({}),
    }),
  ),
  async (req, res) => {
    const {slug, trees, intake} = req.body;
    const {answers} = await planService(slug, trees, intake).catch((err) => {
      throw badInput(err.message);
    });
    const running = await GreenPlan.findOne({userId: req.user.sub, active: true});
    if (running) {
      running.set({slug, trees, intake: answers});
      await running.save();
      return res.json({data: running});
    }
    const plan = await GreenPlan.create({
      userId: req.user.sub,
      email: req.user.email,
      slug,
      trees,
      intake: answers,
      nextAt: new Date(),
    }).catch((err) => {
      throw err.code === 11000 ? conflict('PLAN_RUNNING', 'You have a monthly plan already') : err;
    });
    res.status(201).json({data: plan});
  },
);

greenPlusRoutes.delete('/green/plan', async (req, res) => {
  const stopped = await GreenPlan.findOneAndUpdate(
    {userId: req.user.sub, active: true},
    {$set: {active: false}},
    {new: true},
  );
  if (!stopped) throw notFound('No monthly plan is running');
  res.json({data: stopped});
});

/** Planting days from today on, and the ones this person joined. */
greenPlusRoutes.get('/green/events', async (req, res) => {
  const events = await GreenEvent.find({at: {$gte: new Date(Date.now() - 86_400_000)}})
    .sort({at: 1})
    .limit(50)
    .lean();
  const mine = await GreenSeat.distinct('eventId', {userId: req.user.sub});
  res.json({
    data: events.map(({by: _by, ...e}) => ({
      ...e,
      left: Math.max(0, e.seats - e.taken),
      joined: mine.includes(String(e._id)),
    })),
  });
});

greenPlusRoutes.post(
  '/green/events/:eventId/seat',
  validate(
    z.object({
      name: z.string().trim().min(2).max(80),
      phone: z.string().regex(/^[6-9]\d{9}$/, 'A 10-digit mobile number'),
    }),
  ),
  async (req, res) => {
    const id = isId(req.params.eventId) ? req.params.eventId : null;
    // A seat first (unique per person), then the count: a full or closed event gives the seat back.
    const seat = await GreenSeat.create({eventId: id, userId: req.user.sub, ...req.body}).catch((err) => {
      throw err.code === 11000 ? conflict('JOINED', 'You have a seat already') : err;
    });
    const took = await GreenEvent.updateOne(
      {_id: id, cancelled: false, at: {$gt: new Date()}, $expr: {$lt: ['$taken', '$seats']}},
      {$inc: {taken: 1}},
    );
    if (!took.modifiedCount) {
      await GreenSeat.deleteOne({_id: seat._id});
      throw conflict('FULL', 'This planting day is full or closed');
    }
    res.status(201).json({data: {joined: true}});
  },
);

greenPlusRoutes.delete('/green/events/:eventId/seat', async (req, res) => {
  const gone = await GreenSeat.deleteOne({eventId: req.params.eventId, userId: req.user.sub});
  if (!gone.deletedCount) throw notFound('You have no seat at this planting day');
  await GreenEvent.updateOne({_id: req.params.eventId, taken: {$gt: 0}}, {$inc: {taken: -1}});
  res.json({data: {joined: false}});
});

/** The teams this person is in, with totals; the owner also sees the join code to share. */
greenPlusRoutes.get('/green/teams', async (req, res) => {
  const ids = await GreenMember.distinct('teamId', {userId: req.user.sub});
  const teams = await GreenTeam.find({_id: {$in: ids.filter(isId)}}).lean();
  res.json({
    data: await Promise.all(
      teams.map(async (t) => ({
        _id: t._id,
        name: t.name,
        kind: t.kind,
        public: t.public,
        code: t.code, // members share it to bring others in
        owner: t.ownerId === req.user.sub,
        ...(await teamTotals(String(t._id))),
      })),
    ),
  });
});

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join('');
const roomForTeam = async (userId) => {
  if ((await GreenMember.countDocuments({userId})) >= GREEN_PLUS.teamMax)
    throw conflict('TOO_MANY', `Up to ${GREEN_PLUS.teamMax} teams`);
};

greenPlusRoutes.post(
  '/green/teams',
  validate(
    z.object({name: z.string().trim().min(2).max(80), kind: z.enum(TEAM_KINDS), public: z.boolean().default(false)}),
  ),
  async (req, res) => {
    await roomForTeam(req.user.sub);
    const team = await GreenTeam.create({...req.body, code: newCode(), ownerId: req.user.sub});
    await GreenMember.create({teamId: String(team._id), userId: req.user.sub});
    res.status(201).json({data: team});
  },
);

greenPlusRoutes.post('/green/teams/join', validate(z.object({code: z.string().max(20)})), async (req, res) => {
  const code = cleanCode(req.body.code);
  const team = TEAM_CODE.test(code) && (await GreenTeam.findOne({code}).lean());
  if (!team) throw notFound('No team has this code');
  await roomForTeam(req.user.sub);
  await GreenMember.create({teamId: String(team._id), userId: req.user.sub}).catch((err) => {
    throw err.code === 11000 ? conflict('JOINED', 'You are in this team already') : err;
  });
  res.status(201).json({data: {name: team.name}});
});

/** The owner names the team and chooses whether its page is public. */
greenPlusRoutes.patch(
  '/green/teams/:teamId',
  validate(z.object({name: z.string().trim().min(2).max(80).optional(), public: z.boolean().optional()})),
  async (req, res) => {
    const team =
      isId(req.params.teamId) &&
      (await GreenTeam.findOneAndUpdate(
        {_id: req.params.teamId, ownerId: req.user.sub},
        {$set: req.body},
        {new: true},
      ));
    if (!team) throw notFound('Only the team’s owner changes it');
    res.json({data: team});
  },
);

/** A member leaves; the owner closes the team for everyone. */
greenPlusRoutes.delete('/green/teams/:teamId', async (req, res) => {
  const teamId = isId(req.params.teamId) ? req.params.teamId : null;
  const closed = await GreenTeam.findOneAndDelete({_id: teamId, ownerId: req.user.sub});
  if (closed) await GreenMember.deleteMany({teamId});
  else if (!(await GreenMember.deleteOne({teamId, userId: req.user.sub})).deletedCount)
    throw notFound('You are not in this team');
  res.json({data: {left: true}});
});

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** A financial year's Green orders as CSV: trees, drive, site, certificate, survival, amount. For a company's report. */
greenPlusRoutes.get('/green/report', async (req, res) => {
  const fy = Number(req.query.fy);
  if (!Number.isInteger(fy) || fy < 2020 || fy > 2100) throw badInput('Choose a financial year');
  const orders = await Order.find(
    {
      ...PAID_GREEN,
      userId: req.user.sub,
      paidAt: {$gte: new Date(`${fy}-04-01T00:00:00+05:30`), $lt: new Date(`${fy + 1}-04-01T00:00:00+05:30`)},
    },
    {
      orderNo: 1,
      paidAt: 1,
      serviceSlug: 1,
      serviceName: 1,
      quantity: 1,
      amount: 1,
      fulfilment: 1,
      checks: 1,
      intake: 1,
      invoiceNo: 1,
    },
  )
    .sort({paidAt: 1})
    .lean();
  const rows = [
    [
      'Order',
      'Paid on',
      'Drive',
      'Trees',
      'Planted at',
      'Planted on',
      'Certificate',
      'Alive at last check',
      'For',
      'Paid (₹)',
      'Invoice',
    ],
    ...orders.map((o) => {
      const last = o.checks?.at(-1);
      return [
        o.orderNo,
        new Date(o.paidAt.getTime() + 330 * 60_000).toISOString().slice(0, 10),
        driveName(o.serviceName),
        o.quantity,
        o.fulfilment?.site ?? '',
        o.fulfilment?.plantedOn ?? '',
        o.fulfilment?.site ? greenCertNo(o) : '',
        last ? `${last.alive} (${last.months} months)` : '',
        o.intake?.giftName ?? '',
        o.amount / 100,
        o.invoiceNo ?? '',
      ];
    }),
  ];
  res.set({
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="pirento-green-${financialYear(new Date(`${fy}-06-01`))}.csv"`,
  });
  res.send(rows.map((r) => r.map(csvCell).join(',')).join('\n'));
});

// ── The team ──

/** Admin → Pirento Green: survival checks due, planting days with who is coming, drive details, plans running. */
greenPlusRoutes.get('/staff/green/plus', ...staff, async (_req, res) => {
  const [due, events, drives, plans] = await Promise.all([
    dueChecks(),
    GreenEvent.find({at: {$gte: new Date(Date.now() - 30 * 86_400_000)}})
      .sort({at: 1})
      .limit(50)
      .lean(),
    GreenDrive.find().lean(),
    GreenPlan.countDocuments({active: true}),
  ]);
  const seats = await GreenSeat.find(
    {eventId: {$in: events.map((e) => String(e._id))}},
    {eventId: 1, name: 1, phone: 1},
  ).lean();
  res.json({
    data: {
      due,
      events: events.map((e) => ({...e, people: seats.filter((s) => s.eventId === String(e._id))})),
      drives,
      plans,
    },
  });
});

/** A survival check of one planting: months after it, trees alive, a note, and the photo the team added last. */
greenPlusRoutes.post(
  '/staff/:id/green-check',
  ...staff,
  validate(
    z.object({
      months: z.number().int(),
      alive: z.number().int(),
      note: z.string().trim().max(300).default(''),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
      withPhoto: z.boolean().default(false),
    }),
  ),
  async (req, res) => {
    const order = await findAccessible(req);
    if (order.product !== 'green' || !order.fulfilment?.site) throw badInput('Check a planting once it has its record');
    const problem = checkProblem(req.body, order.quantity);
    if (problem) throw badInput(problem);
    const photo = req.body.withPhoto
      ? await OrderFile.findOne({orderId: String(order._id), from: 'team'}, {_id: 1})
          .sort({createdAt: -1})
          .lean()
      : null;
    if (req.body.withPhoto && !photo) throw badInput('Add the photo to the order’s documents first');
    const {withPhoto: _w, ...rest} = req.body;
    const check = {...rest, at: new Date(), by: req.user.email, ...(photo && {fileId: String(photo._id)})};
    const set = await Order.findOneAndUpdate({_id: order._id}, {$push: {checks: check}}, {new: true});
    audit(req, 'green.check', `#${order.orderNo}`, `${check.alive}/${order.quantity} alive at ${check.months} months`);
    greenChecked(set, check);
    res.status(201).json({data: set});
  },
);

const driveBody = z.object({
  partner: z.string().trim().max(120).default(''),
  about: z.string().trim().max(600).default(''),
  audit: z
    .object({
      by: z.string().trim().min(2).max(120),
      on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      url: z.url().refine((u) => u.startsWith('https://'), 'An https link to the report'),
    })
    .nullable()
    .default(null),
});

greenPlusRoutes.put('/staff/green/drives/:slug', ...staff, validate(driveBody), async (req, res) => {
  const service = await liveService(req.params.slug);
  if (!service || service.product !== 'green') throw notFound('No Pirento Green drive has this name');
  const row = await GreenDrive.findOneAndUpdate(
    {_id: service.slug},
    {$set: req.body},
    {upsert: true, new: true},
  ).lean();
  audit(req, 'green.drive', service.slug, req.body.audit ? `audit by ${req.body.audit.by}` : 'details');
  res.json({data: row});
});

greenPlusRoutes.post(
  '/staff/green/events',
  ...staff,
  validate(
    z.object({
      slug: z.string().max(80).optional(),
      title: z.string().trim().min(3).max(120),
      at: z.coerce.date(),
      place: z.string().trim().min(3).max(200),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
      notes: z.string().trim().max(500).default(''),
      seats: z.number().int().min(1).max(5000),
    }),
  ),
  async (req, res) => {
    if (req.body.at <= new Date()) throw badInput('Choose a time ahead');
    const event = await GreenEvent.create({...req.body, by: req.user.email});
    audit(req, 'green.event', String(event._id), event.title);
    res.status(201).json({data: event});
  },
);

/** Cancels a planting day; everyone with a seat hears. */
greenPlusRoutes.post('/staff/green/events/:eventId/cancel', ...staff, async (req, res) => {
  const event =
    isId(req.params.eventId) &&
    (await GreenEvent.findOneAndUpdate(
      {_id: req.params.eventId, cancelled: false},
      {$set: {cancelled: true}},
      {new: true},
    ).lean());
  if (!event) throw notFound('No open planting day has this id');
  for (const seat of await GreenSeat.find({eventId: String(event._id)}).lean()) eventCancelled(seat, event);
  audit(req, 'green.event-cancel', String(event._id), event.title);
  res.json({data: event});
});
