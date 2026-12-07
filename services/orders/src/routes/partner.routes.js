// Pirento One: become a member, pick a plan, sell every Pirento product (links, booking for a client), pass the
// product quizzes, see clients, sales and earnings, and give a PAN for TDS. A client is linked by /one/claim.
import crypto from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {
  BRAND,
  GIFTOX,
  NO_COMMISSION,
  ONE_LINES,
  PRODUCT_COLOURS,
  oneCertNo,
  packageOf,
  panProblem,
  parseOneCert,
  rateOf,
  validateIntake,
} from '@pirento/shared';
import {
  ApiError,
  badInput,
  callService,
  conflict,
  deviceHash,
  encrypt,
  indiaDay,
  isId,
  notFound,
  requireAuth,
  requireBharatId,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {liveService} from '../lib/catalog.js';
import {bookedByMember} from '../lib/notices.js';
import {bulkOrderFields, giftFields, mustHaveStock} from '../lib/giftox.js';
import {levelNow, lockClient, planOf, statementOf} from '../lib/one.js';
import {nextOrderNo, questionsOf} from '../lib/orders.js';
import {buyPlan} from '../lib/plans.js';
import {passes, publicQuiz, quizOf, trainable} from '../lib/training.js';
import {Client} from '../models/Client.js';
import {takeOne} from '../models/OneCount.js';
import {readOneSettings} from '../models/OneSettings.js';
import {Order} from '../models/Order.js';
import {Partner} from '../models/Partner.js';
import {SaleCommission} from '../models/SaleCommission.js';

export const partnerRoutes = Router();

/**
 * A signed-in customer who came through a member's link is linked to that member (the first member keeps them for
 * a year). Open to every customer: the client needs no Bharat ID, only the member does.
 */
partnerRoutes.post(
  '/one/claim',
  requireAuth,
  validate(
    z.object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^P[0-9A-F]{6}$/),
    }),
  ),
  async (req, res) => {
    if (req.user.role !== 'customer') return res.json({data: {linked: false}});
    const lock = await lockClient({
      clientId: req.user.sub,
      code: req.body.code,
      via: 'link',
      device: deviceHash(req.get('user-agent')),
    });
    res.json({data: {linked: lock?.code === req.body.code}});
  },
);

/**
 * Anyone checks a member certificate (PO-…) on Verify: the name and last four of the member's Bharat ID, since when,
 * the products they passed the quiz for, and whether it holds (still a member, Bharat ID still live). Never money.
 */
partnerRoutes.get('/one/certificates/:ref', async (req, res) => {
  const code = parseOneCert(req.params.ref);
  const partner =
    code && (await Partner.findOne({code}, {userId: 1, code: 1, createdAt: 1, trained: 1, removed: 1}).lean());
  if (!partner) throw notFound('No Pirento One member has this certificate number');
  const id = await callService(config.identityUrl, '/internal/issued', {userId: partner.userId});
  res.json({
    data: {
      number: oneCertNo(partner.code),
      code: partner.code,
      name: id.name,
      last4: id.last4,
      since: partner.createdAt,
      trained: partner.trained.map((t) => t.product),
      valid: id.issued && !partner.removed?.at,
      ended: partner.removed?.at ? 'removed' : id.issued ? null : 'bharat-id', // why it no longer holds
    },
  });
});

/**
 * A member's badge for their own website: an SVG that says whether the certificate holds today, to be wrapped in a
 * link to /verify/<number>. Read live, kept an hour by browsers; it names only the certificate number.
 */
partnerRoutes.get('/one/badge/:ref', async (req, res) => {
  const code = parseOneCert(req.params.ref);
  const partner = code && (await Partner.findOne({code}, {userId: 1, code: 1, removed: 1}).lean());
  const id = partner && (await callService(config.identityUrl, '/internal/issued', {userId: partner.userId}));
  const valid = Boolean(partner && id?.issued && !partner.removed?.at);
  res.set({'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=3600'});
  res.send(oneBadge(partner ? oneCertNo(partner.code) : 'Not found', valid));
});

partnerRoutes.use('/partner', requireAuth, requireBharatId); // Pirento One opens once a Bharat ID is issued

/** The caller's member record, made on first use. Joining twice returns the same code. */
async function partnerOf(req) {
  const userId = req.user.sub;
  const existing = await Partner.findOne({userId});
  if (existing) return existing;
  try {
    return await Partner.create({
      userId,
      code: `P${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      device: deviceHash(req.get('user-agent')),
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    return Partner.findOne({userId}); // a parallel join made it first
  }
}

const mustBeMember = async (req) => {
  const partner = await Partner.findOne({userId: req.user.sub}).lean();
  if (!partner) throw conflict('NOT_MEMBER', 'Join Pirento One first');
  return partner;
};

const REMOVED = 'Our team has taken you off Pirento One. Write to support if you think this is a mistake.';

/** A member the team has not taken off: only they find clients, book, train or buy a plan. */
const mustBeActive = async (req) => {
  const partner = await mustBeMember(req);
  if (partner.removed?.at) throw new ApiError(403, 'MEMBER_REMOVED', REMOVED);
  return partner;
};

/** Joining puts you on the free plan. */
partnerRoutes.post('/partner/join', async (req, res) => {
  const partner = await partnerOf(req);
  res.status(201).json({data: partner});
});

/** Buys (or renews) a paid plan from the wallet; joins first if needed. */
partnerRoutes.post(
  '/partner/plan',
  validate(z.object({planId: z.string().refine(isId, 'Not a plan')})),
  async (req, res) => {
    const member = await partnerOf(req);
    if (member.removed?.at) throw new ApiError(403, 'MEMBER_REMOVED', REMOVED);
    const partner = await buyPlan(member, req.body.planId);
    res.json({data: {code: partner.code, plan: await planOf(partner)}});
  },
);

partnerRoutes.get('/partner/me', async (req, res) => {
  const partner = await Partner.findOne({userId: req.user.sub}).lean();
  if (!partner) return res.json({data: null});
  const [plan, level, settings, orders, sales, clients] = await Promise.all([
    planOf(partner),
    levelNow(partner),
    readOneSettings(),
    // The order, never the client: no email, no checkout answers.
    Order.find(
      {ref: partner.code},
      {
        orderNo: 1,
        serviceName: 1,
        product: 1,
        quantity: 1,
        status: 1,
        amount: 1,
        createdAt: 1,
        'bookedBy.partner': 1,
        'commission.amount': 1,
        'commission.tds': 1,
        'commission.paid': 1,
      },
    )
      .sort({createdAt: -1})
      .limit(200)
      .lean(),
    SaleCommission.find({userId: partner.userId}, {clientId: 0, lockUntil: 0}).sort({createdAt: -1}).limit(200).lean(),
    Client.aggregate([
      {$match: {partnerUserId: partner.userId, until: {$gt: new Date()}}},
      {$group: {_id: '$via', n: {$sum: 1}}},
    ]),
  ]);
  res.json({
    data: {
      code: partner.code,
      since: partner.createdAt,
      removed: partner.removed?.at ? {at: partner.removed.at, reason: partner.removed.reason} : null,
      plan,
      // What each line earns on this plan today, with the level bonus where the line earns at all.
      rates: ONE_LINES.map((l) => {
        const base = rateOf(plan, l.key);
        return {...l, pct: base ? base + (level?.bonusPct ?? 0) : 0};
      }),
      level,
      levels: settings.levels,
      tds: settings.tds,
      pan: partner.pan?.last4 ? {last4: partner.pan.last4, name: partner.pan.name} : null,
      trained: partner.trained.map((t) => t.product),
      clients: Object.fromEntries(clients.map((c) => [c._id, c.n])),
      orders,
      sales,
    },
  });
});

/** The member's earnings in one financial year (?fy=2026 for April 2026 to March 2027). */
partnerRoutes.get('/partner/statement', async (req, res) => {
  const partner = await mustBeMember(req);
  const india = new Date(Date.now() + 330 * 60_000);
  const current = india.getUTCFullYear() - (india.getUTCMonth() < 3 ? 1 : 0);
  const fy = Number(req.query.fy) || current;
  if (fy < 2024 || fy > current) throw badInput('Choose a financial year');
  const from = new Date(`${fy}-04-01T00:00:00+05:30`);
  const to = new Date(`${fy + 1}-04-01T00:00:00+05:30`);
  res.json({data: {fy, ...(await statementOf(partner.userId, from, to))}});
});

/** The PAN TDS is deducted against; sealed, shown back as its last four only. */
partnerRoutes.put(
  '/partner/pan',
  validate(z.object({name: z.string().trim().min(2).max(80), pan: z.string().trim().toUpperCase()})),
  async (req, res) => {
    const problem = panProblem(req.body.pan);
    if (problem) throw badInput(problem);
    await mustBeMember(req);
    const pan = {
      sealed: encrypt(config.fileKey, Buffer.from(req.body.pan)),
      last4: req.body.pan.slice(-4),
      name: req.body.name,
      at: new Date(),
    };
    await Partner.updateOne({userId: req.user.sub}, {$set: {pan}});
    res.json({data: {last4: pan.last4, name: pan.name}});
  },
);

// ── Product quizzes ──

partnerRoutes.get('/partner/training', async (req, res) => {
  const partner = await mustBeActive(req);
  const passed = new Set(partner.trained.map((t) => t.product));
  res.json({data: trainable.map((t) => ({...publicQuiz(quizOf(t.slug)), passed: passed.has(t.slug)}))});
});

partnerRoutes.post(
  '/partner/training/:slug',
  validate(z.object({answers: z.array(z.number().int().min(0).max(9)).max(10)})),
  async (req, res) => {
    await mustBeActive(req);
    const quiz = quizOf(String(req.params.slug));
    if (!quiz) throw badInput('No quiz for this product');
    const ok = passes(quiz, req.body.answers);
    if (ok) {
      await Partner.updateOne(
        {userId: req.user.sub, 'trained.product': {$ne: quiz.slug}},
        {$push: {trained: {product: quiz.slug, at: new Date()}}},
      );
    }
    res.json({data: {passed: ok}});
  },
);

// ── Booking for a client ──

/**
 * The member books a service for a client, who pays for it from their own account: no money passes through the
 * member. Same price and answer checks as checkout; the member must have passed that product's quiz; a client of
 * another member cannot be booked; a few bookings a day.
 */
partnerRoutes.post(
  '/partner/book',
  validate(
    z.object({
      serviceSlug: z.string().max(80),
      packageId: z.string().max(40).optional(),
      name: z.string().trim().min(2).max(80),
      email: z.email().toLowerCase(),
      intake: z.record(z.string(), z.string()).default({}),
      recipients: z.array(z.record(z.string(), z.string())).max(GIFTOX.maxRecipients).optional(), // gift boxes to many
      consent: z.literal(true, {error: 'Confirm the client agreed to the terms and to be booked'}),
    }),
  ),
  async (req, res) => {
    const partner = await mustBeActive(req);
    const service = await liveService(req.body.serviceSlug);
    if (!service?.price) throw new ApiError(400, 'NOT_FOR_SALE', 'This service cannot be bought online yet');
    if (NO_COMMISSION.includes(service.product)) throw badInput('Pirento One does not sell this product');
    if (!partner.trained.some((t) => t.product === service.product)) {
      throw conflict('TRAINING', 'Pass this product’s quiz in Pirento One → Training first');
    }
    const settings = await callService(config.catalogUrl, '/internal/settings', {}).catch(() => null);
    if (settings?.paused.includes(service.product)) {
      throw new ApiError(503, 'PAUSED', 'Orders for this product are paused for now');
    }
    const pack = packageOf(service, req.body.packageId);
    if (!pack) throw badInput('Choose one of the packages on offer');
    // A company's gift boxes to many people, or one service as at checkout.
    let fields;
    if (req.body.recipients) fields = await bulkOrderFields(service, pack, req.body.recipients, req.body.intake);
    else {
      const {answers, error} = validateIntake(service, req.body.intake);
      if (error) throw badInput(error);
      if (service.product === 'giftox') await mustHaveStock({serviceSlug: service.slug, serviceName: service.name});
      fields = {
        quantity: 1,
        amount: pack.price * 100,
        intake: answers,
        ...questionsOf(service),
        ...giftFields(service.product, answers),
      };
    }
    const {bookingsPerDay} = await readOneSettings();
    if (!(await takeOne(`book-${partner.userId}-${indiaDay()}`, bookingsPerDay))) {
      throw conflict('TOO_MANY', `Up to ${bookingsPerDay} bookings a day`);
    }

    const account = await callService(config.authUrl, '/internal/account-for', {
      email: req.body.email,
      name: req.body.name,
    });
    if (account.userId === partner.userId) throw badInput('Book for a client, not for yourself');
    const lock = await lockClient({clientId: account.userId, code: partner.code, via: 'booking'});
    if (lock?.code !== partner.code)
      throw conflict('ANOTHER_MEMBER', 'This customer is with another Pirento One member');

    const order = await Order.create({
      orderNo: await nextOrderNo(),
      userId: account.userId,
      email: req.body.email,
      product: service.product,
      serviceSlug: service.slug,
      serviceName: service.name,
      package: {id: pack.id, name: pack.name},
      ...fields,
      ref: partner.code,
      bookedBy: {id: partner.userId, email: req.user.email, partner: true},
      timeline: [{status: 'pending_payment', note: 'Booked for you by your Pirento One member'}],
    });
    bookedByMember(order);
    // A new account has no way in yet: a one-time sign-in link straight to the order.
    if (account.created) {
      callService(config.authUrl, '/internal/continue-link', {
        userId: account.userId,
        brand: 'Pirento One',
        label: `Order #${order.orderNo}`,
        note: `${service.name} was booked for you. Sign in with this link to pay for it.`,
        next: `/${service.product}/dashboard/orders/${order._id}`,
      }).catch((err) => console.error('booking sign-in link', err.message));
    }
    res.status(201).json({
      data: {_id: order._id, orderNo: order.orderNo, serviceName: order.serviceName, amount: order.amount},
    });
  },
);

/** The badge drawn in Pirento One's own colours (brand register); `number` is a PO- code or "Not found". */
function oneBadge(number, valid) {
  const {dark, accent} = PRODUCT_COLOURS.one;
  const line = valid ? 'Verified member' : 'Not valid today';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="56" viewBox="0 0 220 56" role="img" aria-label="Pirento One: ${line}, ${number}">
<rect width="220" height="56" rx="12" fill="${dark}"/>
<circle cx="28" cy="28" r="12" fill="${valid ? accent : BRAND.neutral}"/>
<path d="M22 28l4 4 8-8" stroke="${dark}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"${valid ? '' : ' opacity="0"'}/>
<text x="50" y="24" fill="${BRAND.white}" font-family="system-ui, sans-serif" font-size="13" font-weight="600">Pirento One · ${line}</text>
<text x="50" y="42" fill="${BRAND.neutral}" font-family="system-ui, sans-serif" font-size="11">${number} · check on pirento.com</text>
</svg>`;
}
