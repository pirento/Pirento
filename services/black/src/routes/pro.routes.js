// Pirento Black's professionals: a CA, advocate or tax professional with an issued Bharat ID asks to join (our team
// checks the registration), then keeps a card per client and works on that client's books, documents and returns.
// Charged work becomes one bill a day, paid from the wallet or the bank (eNACH).
import mongoose from 'mongoose';
import {Router} from 'express';
import {z} from 'zod';
import {
  CLIENT_SERVICES,
  CLIENT_TYPES,
  GST_FREQUENCY,
  dueStatus,
  returnsDue,
  proClientProblem,
  maskPan,
  proProblem,
  workspaceKey,
} from '@pirento/shared';
import {
  ApiError,
  badInput,
  callService,
  conflict,
  dropFiles,
  env,
  indiaDay,
  isId,
  notFound,
  requireBharatId,
  sealFile,
  validate,
  createWithin,
} from '@pirento/shared/server';
import {config, mandateOn} from '../config.js';
import {createMandate, mandateStatus} from '../lib/digio.js';
import {proRequest} from '../lib/notices.js';
import {collectBill} from '../lib/proBills.js';
import {Pro} from '../models/Pro.js';
import {ProBill} from '../models/ProBill.js';
import {ProClient} from '../models/ProClient.js';
import {ProMandate} from '../models/ProMandate.js';
import {Filing} from '../models/Filing.js';
import {Txn} from '../models/Txn.js';
import {Upload} from '../models/Upload.js';
import {readSettings} from '../models/Settings.js';
import {Usage} from '../models/Usage.js';

export const proRoutes = Router();
const MAX_CLIENTS = 1000; // shortcut: one professional's client list in one page; paginate past a thousand

const text = (n) => z.string().trim().max(n).optional();
const upper = (n) =>
  z
    .string()
    .trim()
    .max(n)
    .transform((s) => s.toUpperCase())
    .optional();

/** Whether this account holds an issued Bharat ID: a professional needs their own before they apply or are approved. */
export const hasBharatId = (userId) =>
  callService(env('IDENTITY_URL', 'http://127.0.0.1:4005'), '/internal/issued', {userId}).then((r) => r.issued);

async function approved(req) {
  const pro = await Pro.findOne({_id: req.user.sub, status: 'approved'}).lean();
  if (!pro) throw new ApiError(403, 'NOT_A_PRO', 'Only a professional our team has checked can do this');
  return pro;
}

/** Everything the Clients and Billing pages show: the professional's standing, and once approved their clients. */
proRoutes.get('/pro/me', async (req, res) => {
  const me = req.user.sub;
  const [pro, s, bharatId] = await Promise.all([
    Pro.findById(me).lean(),
    readSettings(),
    hasBharatId(me).catch(() => null), // unknown when identity does not answer; apply checks again
  ]);
  const data = {
    pro,
    bharatId,
    workPrices: s.workPrices ?? {},
    proLimit: s.proLimit ?? null,
    mandateOn: mandateOn(),
    digio: {sdk: config.digio.sdk, environment: config.digio.environment},
  };
  if (pro?.status === 'approved') {
    const [clients, today, unpaid, mandate] = await Promise.all([
      ProClient.find({proId: me, status: 'active'}).sort({name: 1}).limit(MAX_CLIENTS).lean(),
      Usage.aggregate([
        {$match: {proId: me, day: indiaDay()}},
        {$group: {_id: null, amount: {$sum: '$amount'}, count: {$sum: 1}}},
      ]),
      ProBill.countDocuments({proId: me, status: {$in: ['failed', 'collecting']}}),
      ProMandate.findById(me, {token: 0}).lean(),
    ]);
    Object.assign(data, {
      // A professional typed the PAN of a client account they made; a person's own account shows it masked.
      clients: clients.map((c) => (c.via === 'granted' ? {...c, pan: maskPan(c.pan)} : c)),
      today: today[0] ?? {amount: 0, count: 0},
      unpaid,
      mandate,
    });
  }
  res.json({data});
});

/**
 * Every client at a glance: the returns due now from each card (GST and income tax, with where each stands in that
 * client's books) and what waits in the books (files not read, bank lines neither matched nor headed).
 */
proRoutes.get('/pro/overview', async (req, res) => {
  const pro = await approved(req);
  const clients = await ProClient.find({proId: pro._id, status: 'active'}).sort({name: 1}).limit(MAX_CLIENTS).lean();
  const owners = clients.map((c) => c.owner);
  const [filings, unread, loose] = await Promise.all([
    Filing.find({owner: {$in: owners}, status: {$ne: 'failed'}}, {owner: 1, kind: 1, period: 1, status: 1, ack: 1})
      .sort({createdAt: -1})
      .limit(20_000)
      .lean(),
    Upload.aggregate([
      {$match: {userId: {$in: owners}, status: {$ne: 'read'}}},
      {$group: {_id: '$userId', n: {$sum: 1}}},
    ]),
    Txn.aggregate([
      {$match: {userId: {$in: owners}, 'match.id': {$exists: false}, head: {$exists: false}}},
      {$group: {_id: '$userId', n: {$sum: 1}}},
    ]),
  ]);
  const count = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
  const [u, l] = [count(unread), count(loose)];
  res.json({
    data: clients.map((c) => ({
      _id: c._id,
      name: c.name,
      via: c.via,
      services: c.services ?? [],
      due: returnsDue(c).map((d) =>
        dueStatus(
          d,
          filings.filter((f) => f.owner === c.owner),
        ),
      ),
      unread: u[c.owner] ?? 0,
      loose: l[c.owner] ?? 0,
    })),
  });
});

// The first bytes of each certificate type we take.
const CERT_START = {'application/pdf': '%PDF', 'image/jpeg': '\xff\xd8\xff', 'image/png': '\x89PNG'};

const proBody = z.object({
  kind: z.enum(['ca', 'advocate', 'tax']),
  name: z.string().trim().min(1).max(120),
  firm: text(160),
  regNo: z.string().trim().max(40),
  council: text(120),
  pan: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase()),
  mobile: text(10),
  // The registration or membership certificate (ICAI, Bar Council, GST practitioner): needed once, may be replaced.
  certificate: z
    .object({
      name: z.string().trim().min(1).max(120),
      type: z.enum(Object.keys(CERT_START)),
      data: z.string().max(7_000_000), // base64, about 5 MB
    })
    .optional(),
});

/** What waits on a professional, for the Pirento dashboard: an unpaid daily bill holding their work. */
proRoutes.get('/pro/waiting', async (req, res) => {
  const pro = await Pro.findById(req.user.sub, {status: 1, held: 1}).lean();
  const unpaid = pro ? await ProBill.countDocuments({proId: pro._id, status: 'failed'}) : 0;
  res.json({data: {status: pro?.status ?? null, held: Boolean(pro?.held), unpaid}});
});

/** Asks to work for clients, with the person's own issued Bharat ID and certificate; one turned down may ask again. */
proRoutes.post('/pro/apply', requireBharatId, validate(proBody), async (req, res) => {
  const {certificate, ...details} = req.body;
  const problem = proProblem(details);
  if (problem) throw badInput(problem);
  const before = await Pro.findById(req.user.sub).select('+certificate.file').lean();
  if (before && !['requested', 'rejected'].includes(before.status))
    throw conflict('PRO_DECIDED', 'Your account is already checked');
  if (!certificate && !before?.certificate?.at)
    throw badInput('Add your registration certificate (PDF, JPG or PNG, up to 5 MB)');
  const set = {...details, status: 'requested'};
  if (certificate) {
    const bytes = Buffer.from(certificate.data, 'base64');
    // Checked by its first bytes, since the team opens it: a PDF or a photo, nothing else.
    if (!bytes.subarray(0, 4).toString('latin1').startsWith(CERT_START[certificate.type]))
      throw badInput('The certificate must be a PDF, JPG or PNG file');
    const {name, type} = certificate;
    set.certificate = {
      name,
      type,
      size: bytes.length,
      at: new Date(),
      file: await sealFile(config.fileKey, bytes, 'black-pros'),
    };
  }
  const pro = before
    ? await Pro.findOneAndUpdate(
        {_id: req.user.sub, status: {$in: ['requested', 'rejected']}},
        {$set: set, $unset: {reason: 1}},
        {new: true},
      )
    : await Pro.create({_id: req.user.sub, ...set}).catch((err) => (err.code === 11000 ? null : Promise.reject(err)));
  if (!pro) {
    if (set.certificate) await dropFiles([set.certificate.file]);
    throw conflict('PRO_DECIDED', 'Your account is already checked');
  }
  // A replaced certificate's old bytes go.
  if (set.certificate && before?.certificate?.file) await dropFiles([before.certificate.file]);
  proRequest(pro);
  res.status(before ? 200 : 201).json({data: pro});
});

const clientBody = z.object({
  name: z.string().trim().min(1).max(160),
  type: z.enum(Object.keys(CLIENT_TYPES)).optional(),
  pan: upper(10),
  gstin: upper(15),
  born: text(10),
  address: text(300),
  state: text(60),
  contact: text(120),
  email: text(160),
  mobile: text(10),
  gstFrequency: z.enum(Object.keys(GST_FREQUENCY)).optional(),
  audit: z.boolean().optional(),
  services: z
    .array(z.enum(Object.keys(CLIENT_SERVICES)))
    .max(5)
    .optional(),
  notes: text(1000),
});

/** A client account the professional keeps the books of. */
proRoutes.post('/pro/clients', validate(clientBody), async (req, res) => {
  const pro = await approved(req);
  const problem = proClientProblem(req.body);
  if (problem) throw badInput(problem);
  const _id = new mongoose.Types.ObjectId();
  const c = await createWithin(ProClient, {proId: pro._id, status: 'active'}, MAX_CLIENTS, {
    _id,
    proId: pro._id,
    owner: workspaceKey(_id),
    via: 'made',
    ...req.body,
  });
  if (!c) throw conflict('TOO_MANY', `Up to ${MAX_CLIENTS} client accounts`);
  res.status(201).json({data: c});
});

const ownClient = async (req) => {
  const c = isId(req.params.id) && (await ProClient.findOne({_id: req.params.id, proId: req.user.sub}));
  if (!c) throw notFound('No client account of yours has this id');
  return c;
};

proRoutes.put('/pro/clients/:id', validate(clientBody), async (req, res) => {
  const c = await ownClient(req);
  // A person who gave access keeps their own details; the professional sets only their services and notes.
  const body = c.via === 'made' ? req.body : {services: req.body.services, notes: req.body.notes};
  const problem = proClientProblem({name: c.name, ...body});
  if (problem) throw badInput(problem);
  Object.assign(c, body);
  await c.save();
  res.json({data: c});
});

/** Stops working for a client; the books stay where they are. */
proRoutes.delete('/pro/clients/:id', async (req, res) => {
  const c = await ownClient(req);
  await ProClient.updateOne({_id: c._id}, {$set: {status: 'ended'}});
  res.json({data: {ended: true}});
});

/** The professional's charged work of one day (today by default) and their bills. */
proRoutes.get('/pro/usage', async (req, res) => {
  await approved(req);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day ?? '') ? req.query.day : indiaDay();
  res.json({data: await Usage.find({proId: req.user.sub, day}).sort({createdAt: -1}).limit(500).lean()});
});

proRoutes.get('/pro/bills', async (req, res) => {
  res.json({data: await ProBill.find({proId: req.user.sub}, {lockUntil: 0}).sort({day: -1}).limit(120).lean()});
});

proRoutes.get('/pro/bills/:id', async (req, res) => {
  const bill = isId(req.params.id) && (await ProBill.findOne({_id: req.params.id, proId: req.user.sub}).lean());
  if (!bill) throw notFound('No bill of yours has this id');
  res.json({
    data: {
      bill,
      lines: await Usage.find({billId: String(bill._id)})
        .sort({createdAt: 1})
        .lean(),
    },
  });
});

/** Pays an unpaid bill from the wallet now (after adding money), which lifts the hold once nothing else is unpaid. */
proRoutes.post('/pro/bills/:id/pay', async (req, res) => {
  const bill = isId(req.params.id) && (await ProBill.findOne({_id: req.params.id, proId: req.user.sub}).lean());
  if (!bill) throw notFound('No bill of yours has this id');
  if (!['open', 'failed'].includes(bill.status)) throw badInput('This bill is not waiting to be paid');
  const r = await collectBill(bill, new Date(), {walletOnly: true});
  if (r === 'short') throw new ApiError(402, 'INSUFFICIENT_BALANCE', 'Add money to your wallet first');
  if (r === 'busy') throw conflict('BUSY', 'This bill is being taken right now. Look again in a minute.');
  res.json({data: await ProBill.findById(bill._id).lean()});
});

/** Bank auto-pay for daily bills: starts the eNACH mandate in Digio's SDK, or checks whether the bank registered it. */
proRoutes.post(
  '/pro/mandate',
  validate(z.object({maxRupees: z.number().int().min(1000).max(1000000), mobile: z.string().regex(/^[6-9]\d{9}$/)})),
  async (req, res) => {
    const pro = await approved(req);
    if (!mandateOn()) throw new ApiError(503, 'MANDATE_OFF', 'Bank auto-pay is not switched on yet');
    if (await ProMandate.exists({_id: pro._id, status: 'active'})) throw conflict('HAS_MANDATE', 'Auto-pay is set up');
    const maxAmount = req.body.maxRupees * 100;
    const r = await createMandate({proId: pro._id, identifier: req.body.mobile, name: pro.name, maxAmount});
    await ProMandate.updateOne(
      {_id: pro._id},
      {$set: {digioId: r.id, token: r.token, maxAmount, status: 'requested'}, $unset: {umrn: 1}},
      {upsert: true},
    );
    res.json({data: {id: r.id, token: r.token, identifier: req.body.mobile}});
  },
);

proRoutes.post('/pro/mandate/check', async (req, res) => {
  const m = await ProMandate.findById(req.user.sub);
  if (!m) throw notFound('No auto-pay started');
  const r = await mandateStatus(m.digioId);
  await ProMandate.updateOne({_id: m._id}, {$set: {status: r.status, ...(r.umrn && {umrn: r.umrn})}});
  res.json({data: {status: r.status}});
});
