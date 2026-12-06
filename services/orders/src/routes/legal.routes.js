// Pirento Legal's desk: quotes paid in parts after a consultation, consultation time slots, the expert on an order,
// renewal dates, ratings, court cases with hearing dates, and documents a person makes and signs themselves.
import crypto from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {diyTemplate, diyValues, isConsultation, milestonesProblem} from '@pirento/shared';
import {
  ACCESS,
  ApiError,
  audit,
  badInput,
  callService,
  conflict,
  isId,
  nextSeq,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config, digioOn} from '../config.js';
import {liveService} from '../lib/catalog.js';
import {signRequest, signedDocument} from '../lib/digio.js';
import {checkDiy} from '../lib/diy.js';
import {findAccessible, findOwn, nextOrderNo, questionsOf} from '../lib/orders.js';
import {linesPdf} from '../lib/pdf.js';
import {consultBooked, diyNews, quoteReady} from '../lib/notices.js';
import {ConsultSlot} from '../models/ConsultSlot.js';
import {CourtCase} from '../models/CourtCase.js';
import {DiyDoc} from '../models/DiyDoc.js';
import {Expert} from '../models/Expert.js';
import {Order} from '../models/Order.js';
import {Shipment} from '../models/Shipment.js';

export const legalRoutes = Router();
const staff = [requireAuth, requireRole(...ACCESS.orders)];
const HOUR = 3_600_000;
const BOOK_AHEAD = 2 * HOUR; // a slot is booked or cancelled at least two hours before the call
const OPEN = ['paid', 'in_progress'];

const legalOrder = async (req) => {
  const order = await findAccessible(req);
  if (order.product !== 'legal') throw badInput('This is not a Pirento Legal order');
  return order;
};

// ── Quotes in parts ──

/** After a consultation the team sends a quote: one unpaid order per part; parts after the first wait until opened. */
legalRoutes.post(
  '/staff/:id/quote',
  ...staff,
  validate(
    z.object({
      serviceSlug: z.string().max(80).optional(),
      parts: z.array(z.object({title: z.string().trim().max(80), amountRupees: z.coerce.number()})),
      note: z.string().trim().max(500).default(''),
    }),
  ),
  async (req, res) => {
    const from = await legalOrder(req);
    const problem = milestonesProblem(req.body.parts);
    if (problem) throw badInput(problem);
    const service = await liveService(req.body.serviceSlug || from.serviceSlug);
    if (!service || service.product !== 'legal') throw badInput('Choose a Pirento Legal service');
    const id = crypto.randomUUID();
    // One quote per order, taken by one conditional update so two clicks never send two.
    const took = await Order.updateOne({_id: from._id, quoted: {$exists: false}}, {$set: {quoted: id}});
    if (!took.modifiedCount) throw conflict('QUOTED', 'A quote was already sent from this order');
    const of = req.body.parts.length;
    const parts = [];
    for (const [i, p] of req.body.parts.entries()) {
      parts.push(
        await Order.create({
          orderNo: await nextOrderNo(),
          userId: from.userId,
          email: from.email,
          product: 'legal',
          serviceSlug: service.slug,
          serviceName: service.name,
          quantity: 1,
          amount: Math.round(p.amountRupees * 100),
          intake: from.intake ?? {},
          ...questionsOf(service),
          quote: {id, part: i + 1, of, title: p.title, note: req.body.note, fromOrderNo: from.orderNo},
          ...(i > 0 && {held: true}),
          bookedBy: {id: req.user.sub, email: req.user.email},
          timeline: [{status: 'pending_payment', note: `Quote part ${i + 1} of ${of}: ${p.title}`}],
        }),
      );
    }
    audit(req, 'legal.quote', `#${from.orderNo}`, `${of} part(s) for ${service.slug}`);
    quoteReady(
      parts[0],
      parts.reduce((n, o) => n + o.amount, 0),
    );
    res.status(201).json({data: parts});
  },
);

/** Opens the next part of a quote for payment. */
legalRoutes.post('/staff/:id/release', ...staff, async (req, res) => {
  const order = await legalOrder(req);
  const opened = await Order.findOneAndUpdate(
    {_id: order._id, held: true, status: 'pending_payment'},
    {$unset: {held: 1}, $push: {timeline: {status: 'pending_payment', note: 'Open for payment'}}},
    {new: true},
  );
  if (!opened) throw conflict('NOT_HELD', 'This part is not waiting to be opened');
  audit(req, 'legal.release', `#${order.orderNo}`);
  quoteReady(opened);
  res.json({data: opened});
});

/** The customer turns a quote down: every unpaid part is cancelled. */
legalRoutes.post('/legal/quotes/:quoteId/decline', requireAuth, async (req, res) => {
  const r = await Order.updateMany(
    {userId: req.user.sub, 'quote.id': String(req.params.quoteId), status: 'pending_payment'},
    {$set: {status: 'cancelled'}, $unset: {held: 1}, $push: {timeline: {status: 'cancelled', note: 'Quote declined'}}},
  );
  if (!r.modifiedCount) throw notFound('No unpaid quote to decline');
  res.json({data: {cancelled: r.modifiedCount}});
});

// ── Renewals and ratings ──

legalRoutes.patch(
  '/staff/:id/renewal',
  ...staff,
  validate(
    z.object({
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable(),
    }),
  ),
  async (req, res) => {
    const order = await legalOrder(req);
    const at = req.body.date && new Date(`${req.body.date}T09:00:00+05:30`);
    if (at && at <= new Date()) throw badInput('Choose a date ahead');
    const updated = await Order.findByIdAndUpdate(order._id, at ? {$set: {renewsAt: at}} : {$unset: {renewsAt: 1}}, {
      new: true,
    });
    audit(req, 'legal.renewal', `#${order.orderNo}`, req.body.date ?? 'cleared');
    res.json({data: updated});
  },
);

legalRoutes.post(
  '/:id/rating',
  requireAuth,
  validate(z.object({stars: z.number().int().min(1).max(5), comment: z.string().trim().max(500).default('')})),
  async (req, res) => {
    const order = await findOwn(req);
    // A gift may be rated once a parcel of it arrived, even while the team has not closed the order.
    const arrived =
      order.product === 'giftox' && (await Shipment.exists({orderId: String(order._id), status: 'delivered'}));
    if (order.status !== 'completed' && !arrived) throw badInput('Rate an order once it is completed');
    const rated = await Order.findOneAndUpdate(
      {_id: order._id, rating: {$exists: false}},
      {$set: {rating: {...req.body, at: new Date()}}},
      {new: true},
    );
    if (!rated) throw conflict('RATED', 'You have rated this order already');
    res.json({data: rated});
  },
);

/** Ratings stay with the team: the experts' names are never shown publicly with them. */
legalRoutes.get('/staff/legal/ratings', ...staff, async (_req, res) => {
  const rows = await Order.find(
    {product: 'legal', rating: {$exists: true}},
    {orderNo: 1, serviceName: 1, assignee: 1, rating: 1},
  )
    .sort({'rating.at': -1})
    .limit(200)
    .lean();
  const average = rows.length ? rows.reduce((n, r) => n + r.rating.stars, 0) / rows.length : null;
  res.json({data: {rows, average}});
});

// ── Experts (the team member on an order, never listed publicly) ──

const EXPERT_TITLES = ['Advocate', 'Chartered Accountant', 'Company Secretary', 'Legal associate'];

legalRoutes.get('/staff/legal/experts', ...staff, async (_req, res) => {
  res.json({data: await Expert.find().sort({name: 1}).lean()});
});

legalRoutes.put(
  '/staff/legal/experts/:userId',
  ...staff,
  validate(
    z.object({
      name: z.string().trim().min(2).max(80),
      title: z.enum(EXPERT_TITLES),
      qualification: z.string().trim().max(120).default(''),
      registration: z.string().trim().max(60).default(''),
      years: z.number().int().min(0).max(70).default(0),
    }),
  ),
  async (req, res) => {
    const userId = String(req.params.userId);
    if (userId !== req.user.sub && req.user.role !== 'superadmin') {
      throw new ApiError(403, 'FORBIDDEN', 'Only a superadmin edits someone else’s profile');
    }
    const e = await Expert.findOneAndUpdate({userId}, {$set: req.body}, {new: true, upsert: true});
    audit(req, 'legal.expert', userId, req.body.name);
    res.json({data: e});
  },
);

// ── Consultation slots ──

legalRoutes.get('/staff/legal/slots', ...staff, async (_req, res) => {
  res.json({
    data: await ConsultSlot.find({start: {$gt: new Date(Date.now() - 2 * HOUR)}})
      .sort({start: 1})
      .limit(300)
      .lean(),
  });
});

legalRoutes.post(
  '/staff/legal/slots',
  ...staff,
  validate(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      times: z
        .array(z.string().regex(/^\d{2}:\d{2}$/))
        .min(1)
        .max(24),
      minutes: z.number().int().min(15).max(120).default(30),
      link: z.string().trim().url().startsWith('https://').max(300),
    }),
  ),
  async (req, res) => {
    const {date, times, minutes, link} = req.body;
    const starts = [...new Set(times)].map((t) => new Date(`${date}T${t}:00+05:30`));
    if (starts.some((d) => Number.isNaN(+d) || d <= new Date())) throw badInput('Choose times ahead');
    const slots = await ConsultSlot.insertMany(
      starts.map((start) => ({start, minutes, link, staffId: req.user.sub, staffEmail: req.user.email})),
    );
    audit(req, 'legal.slots', date, `${slots.length} slot(s)`);
    res.status(201).json({data: slots});
  },
);

legalRoutes.delete('/staff/legal/slots/:slotId', ...staff, async (req, res) => {
  if (!isId(req.params.slotId)) throw notFound('Slot not found');
  const mine = req.user.role === 'superadmin' ? {} : {staffId: req.user.sub};
  const r = await ConsultSlot.deleteOne({_id: req.params.slotId, orderId: null, ...mine});
  if (!r.deletedCount) throw conflict('SLOT_TAKEN', 'Only a free slot of yours can be removed');
  audit(req, 'legal.slot.remove', req.params.slotId);
  res.json({data: {removed: true}});
});

/** Free slots a customer may book (never the staffer or the link until booked). */
legalRoutes.get('/legal/slots', requireAuth, async (_req, res) => {
  const now = Date.now();
  res.json({
    data: await ConsultSlot.find(
      {orderId: null, start: {$gt: new Date(now + BOOK_AHEAD), $lte: new Date(now + 30 * 24 * HOUR)}},
      {start: 1, minutes: 1},
    )
      .sort({start: 1})
      .limit(200)
      .lean(),
  });
});

legalRoutes.post(
  '/legal/slots/:slotId/book',
  requireAuth,
  validate(z.object({orderId: z.string().max(40)})),
  async (req, res) => {
    req.params.id = req.body.orderId;
    const order = await findOwn(req);
    if (!isConsultation(order.serviceSlug) || !OPEN.includes(order.status)) {
      throw badInput('Book a time for a paid consultation');
    }
    if (order.consult?.slotId) throw conflict('BOOKED', 'This consultation has a time already; cancel it first');
    if (!isId(req.params.slotId)) throw notFound('Slot not found');
    const slot = await ConsultSlot.findOneAndUpdate(
      {_id: req.params.slotId, orderId: null, start: {$gt: new Date(Date.now() + BOOK_AHEAD)}},
      {$set: {orderId: String(order._id), orderNo: order.orderNo, userId: order.userId}},
      {new: true},
    ).catch((err) => {
      if (err.code === 11000) throw conflict('BOOKED', 'This consultation has a time already');
      throw err;
    });
    if (!slot) throw conflict('SLOT_GONE', 'That time was just taken. Choose another.');
    const expert = await Expert.findOne({userId: slot.staffId}).lean();
    const updated = await Order.findByIdAndUpdate(
      order._id,
      {
        $set: {
          consult: {
            slotId: String(slot._id),
            at: slot.start,
            minutes: slot.minutes,
            link: slot.link,
            with: expert?.name ?? 'A Pirento expert',
          },
        },
      },
      {new: true},
    );
    consultBooked(updated);
    res.json({data: updated});
  },
);

legalRoutes.post('/legal/slots/:slotId/cancel', requireAuth, async (req, res) => {
  if (!isId(req.params.slotId)) throw notFound('Slot not found');
  const slot = await ConsultSlot.findOneAndUpdate(
    {_id: req.params.slotId, userId: req.user.sub, start: {$gt: new Date(Date.now() + BOOK_AHEAD)}},
    {$set: {orderId: null}, $unset: {orderNo: 1, userId: 1}},
  );
  if (!slot) throw conflict('TOO_LATE', 'A call can be moved up to two hours before it starts');
  await Order.updateOne({_id: slot.orderId}, {$unset: {consult: 1}});
  res.json({data: {cancelled: true}});
});

// ── Court cases ──

const caseBody = z.object({
  title: z.string().trim().min(2).max(120),
  cnr: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{4}\d{12})?$/, 'A CNR is 4 letters and 12 digits')
    .default(''),
  court: z.string().trim().max(120).default(''),
  nextHearing: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});
const hearingAt = (d) => (d ? new Date(`${d}T10:00:00+05:30`) : undefined);

legalRoutes.get('/legal/cases', requireAuth, async (req, res) => {
  res.json({data: await CourtCase.find({userId: req.user.sub}).sort({closed: 1, nextHearing: 1}).lean()});
});

legalRoutes.post('/legal/cases', requireAuth, validate(caseBody), async (req, res) => {
  if ((await CourtCase.countDocuments({userId: req.user.sub})) >= 50) throw badInput('You can track up to 50 cases');
  const c = await CourtCase.create({...req.body, userId: req.user.sub, nextHearing: hearingAt(req.body.nextHearing)});
  res.status(201).json({data: c});
});

const caseUpdate = caseBody.partial().extend({
  closed: z.boolean().optional(),
  note: z.string().trim().max(300).optional(), // what happened at the last hearing
});

async function updateCase(c, body, by) {
  const set = {...body};
  delete set.note;
  if ('nextHearing' in body) set.nextHearing = hearingAt(body.nextHearing) ?? null;
  const push = body.note ? {$push: {hearings: {at: new Date(), note: body.note, by}}} : {};
  return CourtCase.findByIdAndUpdate(c._id, {$set: set, ...push}, {new: true});
}

legalRoutes.patch('/legal/cases/:caseId', requireAuth, validate(caseUpdate), async (req, res) => {
  const c = isId(req.params.caseId) && (await CourtCase.findOne({_id: req.params.caseId, userId: req.user.sub}));
  if (!c) throw notFound('Case not found');
  res.json({data: await updateCase(c, req.body, 'you')});
});

legalRoutes.delete('/legal/cases/:caseId', requireAuth, async (req, res) => {
  const r = isId(req.params.caseId) && (await CourtCase.deleteOne({_id: req.params.caseId, userId: req.user.sub}));
  if (!r?.deletedCount) throw notFound('Case not found');
  res.json({data: {removed: true}});
});

/** The team tracks a case for the customer of an order it handles. */
legalRoutes.get('/staff/:id/cases', ...staff, async (req, res) => {
  const order = await legalOrder(req);
  res.json({data: await CourtCase.find({orderId: String(order._id)}).lean()});
});

legalRoutes.post('/staff/:id/cases', ...staff, validate(caseBody), async (req, res) => {
  const order = await legalOrder(req);
  const c = await CourtCase.create({
    ...req.body,
    userId: order.userId,
    orderId: String(order._id),
    nextHearing: hearingAt(req.body.nextHearing),
  });
  audit(req, 'legal.case', `#${order.orderNo}`, req.body.title);
  res.status(201).json({data: c});
});

legalRoutes.patch('/staff/legal/cases/:caseId', ...staff, validate(caseUpdate), async (req, res) => {
  const c = isId(req.params.caseId) && (await CourtCase.findById(req.params.caseId));
  if (!c?.orderId) throw notFound('Case not found');
  req.params.id = c.orderId;
  await legalOrder(req); // the team may change a case only on an order they may open
  audit(req, 'legal.case.update', String(c._id));
  res.json({data: await updateCase(c, req.body, req.user.email)});
});

// ── Do-it-yourself documents ──

legalRoutes.get('/legal/diy', requireAuth, async (req, res) => {
  res.json({
    data: await DiyDoc.find({userId: req.user.sub}, {values: 0}).sort({createdAt: -1}).limit(100).lean(),
  });
});

/** Pays from the wallet, makes the PDF and sends it to every party for Aadhaar eSign (on an e-stamp when set). */
legalRoutes.post(
  '/legal/diy',
  requireAuth,
  validate(z.object({template: z.string().max(40), values: z.record(z.string(), z.string())})),
  async (req, res) => {
    const template = diyTemplate(req.body.template);
    if (!template) throw notFound('No such document');
    const {values, error} = diyValues(template, req.body.values);
    if (error) throw badInput(error);
    if (!digioOn()) throw new ApiError(503, 'DIGIO_OFF', 'Signing with Digio is not switched on yet');
    const signers = template.parties.map((p) => ({role: p.role, name: values[p.name], mobile: values[p.mobile]}));
    const doc = await DiyDoc.create({
      no: await nextSeq('diy'),
      userId: req.user.sub,
      template: template.id,
      values,
      price: template.price,
      signers,
    });
    try {
      await callService(config.walletUrl, '/internal/debit', {
        userId: doc.userId,
        amount: doc.price,
        ref: `legal-diy-${doc._id}`,
        note: `Pirento Legal · ${template.title} #${doc.no}`.slice(0, 140),
      });
    } catch (err) {
      await DiyDoc.deleteOne({_id: doc._id}); // nothing was charged, so nothing is kept
      throw err;
    }
    try {
      const sent = await signRequest({
        fileName: `${template.id}-${doc.no}.pdf`,
        pdf: linesPdf(template.lines(values)),
        signers,
        reason: template.title,
        callback: `legal-diy-${doc._id}`,
      });
      doc.set({status: 'signing', digio: {docId: sent.id, status: 'requested', stamped: sent.stamped}});
      await doc.save();
      diyNews(doc, 'Sent for signing', `${template.title}: each party gets a link by SMS to sign with Aadhaar.`);
      res.status(201).json({data: doc});
    } catch (err) {
      // Digio refused: the money goes back once (the ref) and the document is marked failed.
      await callService(config.walletUrl, '/internal/credit', {
        userId: doc.userId,
        amount: doc.price,
        ref: `refund-legal-diy-${doc._id}`,
        note: `Refund · ${template.title} #${doc.no} could not be sent for signing`,
      }).catch((e) => console.error('diy refund', doc.no, e.message));
      await DiyDoc.updateOne({_id: doc._id}, {$set: {status: 'failed'}});
      throw err;
    }
  },
);

const ownDiy = async (req) => {
  const doc = isId(req.params.docId) && (await DiyDoc.findOne({_id: req.params.docId, userId: req.user.sub}));
  if (!doc) throw notFound('Document not found');
  return doc;
};

legalRoutes.post('/legal/diy/:docId/check', requireAuth, async (req, res) => {
  const doc = await ownDiy(req);
  res.json({data: doc.status === 'signing' ? await checkDiy(doc) : doc});
});

legalRoutes.get('/legal/diy/:docId/file', requireAuth, async (req, res) => {
  const doc = await ownDiy(req);
  if (doc.status !== 'signed') throw badInput('The document is not signed by everyone yet');
  const file = await signedDocument(doc.digio.docId);
  res.set('content-type', 'application/pdf');
  res.set('content-disposition', `attachment; filename="${doc.template}-${doc.no}.pdf"`);
  res.send(Buffer.from(await file.arrayBuffer()));
});
