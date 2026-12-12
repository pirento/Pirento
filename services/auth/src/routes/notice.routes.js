// Admin → Notifications (superadmins): every event with the channels it goes on, a preview of how it reads on each,
// which channels are set up on this server, the delivery log, a test notice to yourself, and broadcasts: one
// announcement to every customer or every staff member.
import {Router} from 'express';
import {z} from 'zod';
import {NOTICE_CHANNELS, NOTICE_EVENTS, PRODUCTS, renderNotice} from '@pirento/shared';
import {config} from '../config.js';
import {
  ACCESS,
  STAFF,
  audit,
  callService,
  conflict,
  isId,
  notFound,
  requireAuth,
  requireRole,
  validate,
  whatsappNumber,
} from '@pirento/shared/server';
import {NoticeDelivery} from '../models/NoticeDelivery.js';
import {NoticeSetting} from '../models/NoticeSetting.js';
import {Broadcast} from '../models/Broadcast.js';
import {User} from '../models/User.js';
import {PushSub} from '../models/PushSub.js';
import {pushHostOk, vapid} from '../lib/push.js';
import {WA_TEMPLATE, channelReady, deliver, eventSettings, forgetSettings} from '../lib/notices.js';

export const noticeRoutes = Router();
noticeRoutes.use('/staff/notices', requireAuth, requireRole(...ACCESS.notices));

noticeRoutes.get('/staff/notices', async (_req, res) => {
  const events = await eventSettings();
  const site = (process.env.SITE_URL ?? 'https://pirento.com').replace(/\/$/, '');
  res.json({
    data: {
      ready: channelReady(),
      whatsapp: {number: whatsappNumber(), template: WA_TEMPLATE()},
      events: events.map((e) => ({...e, preview: renderNotice({...e.sample, link: '/dashboard'}, site)})),
    },
  });
});

noticeRoutes.put(
  '/staff/notices/:event',
  validate(z.object({channels: z.object(Object.fromEntries(NOTICE_CHANNELS.map((c) => [c, z.boolean()])))})),
  async (req, res) => {
    const event = NOTICE_EVENTS.find((e) => e.id === req.params.event);
    if (!event) throw notFound('No such notification');
    if (event.system) throw conflict('SYSTEM', 'This message goes on fixed channels and cannot be changed');
    await NoticeSetting.findOneAndUpdate(
      {_id: req.params.event},
      {$set: {channels: req.body.channels, updatedBy: req.user.email}},
      {upsert: true},
    );
    await forgetSettings();
    const on = NOTICE_CHANNELS.filter((c) => req.body.channels[c]).join(', ') || 'none';
    audit(req, 'notice.channels', req.params.event, on);
    res.json({data: (await eventSettings()).find((e) => e.id === req.params.event)});
  },
);

/** The last deliveries, newest first, by channel, status or event. */
noticeRoutes.get('/staff/notices/log', async (req, res) => {
  const f = {};
  if (NOTICE_CHANNELS.includes(req.query.channel)) f.channel = req.query.channel;
  if (['sent', 'skipped', 'failed'].includes(req.query.status)) f.status = req.query.status;
  if (NOTICE_EVENTS.some((e) => e.id === req.query.event)) f.event = req.query.event;
  const [items, counts] = await Promise.all([
    NoticeDelivery.find(f).sort({createdAt: -1}).limit(200).lean(),
    NoticeDelivery.aggregate([
      {$match: {createdAt: {$gte: new Date(Date.now() - 7 * 86_400_000)}}},
      {$group: {_id: {channel: '$channel', status: '$status'}, n: {$sum: 1}}},
    ]),
  ]);
  res.json({data: {items, week: counts.map((c) => ({...c._id, n: c.n}))}});
});

/** Sends an event's sample to the signed-in staff member, on the channels it would use for them. */
noticeRoutes.post('/staff/notices/:event/test', async (req, res) => {
  const event = NOTICE_EVENTS.find((e) => e.id === req.params.event);
  if (!event) throw notFound('No such notification');
  const me = await User.findById(req.user.sub);
  const row = {...event.sample, userId: String(me._id), event: event.id, link: '/dashboard'};
  const {route} = await deliver(me, row, {now: false}); // a test goes at once, quiet hours or not
  res.json({data: {route}});
});

// ── Broadcast: one announcement to every customer or every staff member ─

const AUDIENCE = {
  customers: {role: 'customer', suspended: {$ne: true}, email: {$not: /\.invalid$/}},
  staff: {role: {$in: STAFF}, suspended: {$ne: true}},
};

const segmentShape = z
  .object({
    product: z.enum(PRODUCTS.map((p) => p.slug)).optional(),
    state: z.string().trim().min(2).max(60).optional(),
    bharatId: z.enum(['issued', 'none']).optional(),
  })
  .default({});

/** Who an announcement goes to: the audience, narrowed for customers by product bought, state and Bharat ID. */
async function audienceFilter(audience, segment = {}) {
  if (audience !== 'customers') return AUDIENCE[audience];
  const and = [AUDIENCE.customers];
  if (segment.state) and.push({'billing.state': segment.state});
  if (segment.product) {
    const ids = await callService(config.ordersUrl, '/internal/buyers', {product: segment.product});
    and.push({_id: {$in: ids.filter(isId)}});
  }
  if (segment.bharatId) {
    const ids = (await callService(config.identityUrl, '/internal/holders', {})).filter(isId);
    and.push({_id: segment.bharatId === 'issued' ? {$in: ids} : {$nin: ids}});
  }
  return {$and: and};
}

/** Sends one announcement to each person in turn, through the usual channels and choices; progress is saved. */
async function sendBroadcast(b, filter) {
  let sent = 0;
  try {
    for await (const user of User.find(filter).cursor()) {
      await deliver(user, {
        userId: String(user._id),
        event: 'announcement',
        brand: 'Pirento',
        label: b.label,
        big: b.big,
        note: b.note,
        link: b.link,
      }).catch((err) => console.error('broadcast', err.message));
      if (++sent % 50 === 0) await Broadcast.updateOne({_id: b._id}, {$set: {sent}});
    }
    await Broadcast.updateOne({_id: b._id}, {$set: {sent, status: 'done'}});
  } catch (err) {
    await Broadcast.updateOne({_id: b._id}, {$set: {sent, status: 'failed', error: String(err.message).slice(0, 200)}});
  }
}

noticeRoutes.get('/staff/notices/broadcasts', async (_req, res) => {
  res.json({data: await Broadcast.find().sort({createdAt: -1}).limit(20).lean()});
});

/** How many people a segment reaches, before sending. */
noticeRoutes.post(
  '/staff/notices/broadcasts/count',
  validate(z.object({audience: z.enum(['customers', 'staff']), segment: segmentShape})),
  async (req, res) => {
    const filter = await audienceFilter(req.body.audience, req.body.segment);
    res.json({data: {count: await User.countDocuments(filter)}});
  },
);

noticeRoutes.post(
  '/staff/notices/broadcasts',
  validate(
    z.object({
      audience: z.enum(['customers', 'staff']),
      segment: segmentShape,
      label: z.string().trim().min(2).max(80),
      big: z.string().trim().min(2).max(80),
      note: z.string().trim().min(2).max(600),
      link: z
        .string()
        .trim()
        .regex(/^(\/[\w\-/?=&.#]*|https:\/\/\S+)?$/, 'A path on the site, or an https link')
        .max(300)
        .default(''),
    }),
  ),
  async (req, res) => {
    const segment = req.body.audience === 'customers' ? req.body.segment : {};
    const filter = await audienceFilter(req.body.audience, segment);
    const total = await User.countDocuments(filter);
    let b;
    try {
      b = await Broadcast.create({...req.body, segment, total, by: req.user.email});
    } catch (err) {
      if (err.code === 11000) throw conflict('BUSY', 'Another announcement is still being sent');
      throw err;
    }
    const said = Object.entries(segment)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ');
    audit(req, 'notice.broadcast', req.body.audience, `${req.body.big} → ${total}${said ? ` (${said})` : ''}`);
    sendBroadcast(b, filter); // in the background; the list shows its progress
    res.status(201).json({data: b});
  },
);

/** The public VAPID key a browser subscribes with, or null while browser push is off. */
noticeRoutes.get('/push/key', (_req, res) => {
  res.json({data: {key: vapid()?.pub ?? null}});
});

const pushBody = z.object({endpoint: z.string().max(1000).refine(pushHostOk, 'Not a browser push address')});

/** Saves this browser's push subscription for the signed-in person (only the endpoint; pushes carry no payload). */
noticeRoutes.post('/me/push', requireAuth, validate(pushBody), async (req, res) => {
  if (!vapid()) throw conflict('PUSH_OFF', 'Browser notifications are not switched on yet');
  await PushSub.updateOne(
    {endpoint: req.body.endpoint},
    {$set: {userId: req.user.sub}, $setOnInsert: {endpoint: req.body.endpoint}},
    {upsert: true},
  );
  res.json({data: {on: true}});
});

noticeRoutes.delete('/me/push', requireAuth, validate(pushBody), async (req, res) => {
  await PushSub.deleteOne({endpoint: req.body.endpoint, userId: req.user.sub});
  res.json({data: {on: false}});
});
