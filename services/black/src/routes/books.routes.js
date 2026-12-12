// A person's Pirento Black books: their business details, clients, GST invoices they make, files they upload
// (sales copies, purchase bills, bank statements) read by Pirento AI, matching statement lines, and a client's
// statement of account. Only their own records, always.
import {Router} from 'express';
import {z} from 'zod';
import {
  BOOKS,
  clientProblem,
  clientState,
  financialYear,
  gstState,
  headProblem,
  invoiceTotals,
  isGstin,
  lineProblem,
  stateOfGstin,
} from '@pirento/shared';
import {
  badInput,
  conflict,
  dropFiles,
  isId,
  nextSeq,
  notFound,
  openFile,
  sealFile,
  validate,
  createWithin,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {Business} from '../models/Business.js';
import {Client} from '../models/Client.js';
import {Invoice} from '../models/Invoice.js';
import {Txn} from '../models/Txn.js';
import {Upload} from '../models/Upload.js';
import mongoose from 'mongoose';
import {autoMatch, clientStatement, matchTxn, openItems, readUpload} from '../lib/books.js';
import {charge, uncharge, workPrice} from '../lib/practice.js';

export const bookRoutes = Router();

const own = (Model, what) => async (req, id) => {
  const doc = isId(id) && (await Model.findOne({_id: id, userId: req.owner}));
  if (!doc) throw notFound(`No ${what} of yours has this id`);
  return doc;
};
const ownClient = own(Client, 'client');
const ownUpload = own(Upload, 'file');
const ownInvoice = own(Invoice, 'invoice');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = (n) => z.string().trim().max(n).optional();

// ── Business ──

bookRoutes.get('/books/business', async (req, res) => {
  res.json({data: await Business.findById(req.owner).lean()});
});

bookRoutes.put(
  '/books/business',
  validate(
    z.object({
      name: z.string().trim().min(2).max(160),
      gstin: text(15),
      state: text(60),
      address: text(400),
      prefix: text(8),
    }),
  ),
  async (req, res) => {
    const b = {...req.body, gstin: req.body.gstin?.toUpperCase() || undefined};
    if (b.gstin && !isGstin(b.gstin)) throw badInput('That GSTIN is not in the right form');
    b.state = stateOfGstin(b.gstin)?.name ?? gstState(b.state)?.name;
    if (!b.state) throw badInput('Give your state, or your GSTIN');
    b.prefix = (b.prefix || 'INV').toUpperCase();
    if (!BOOKS.prefix.test(b.prefix)) throw badInput('The prefix is up to 8 letters, digits or dashes');
    res.json({data: await Business.findOneAndUpdate({_id: req.owner}, {$set: b}, {upsert: true, new: true}).lean()});
  },
);

// ── Clients ──

const clientBody = z.object({
  name: z.string().trim().min(1).max(120),
  gstin: text(15),
  state: text(60),
  address: text(400),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  phone: text(20),
});
const cleanClient = (body) => {
  const c = {...body, gstin: body.gstin?.toUpperCase() || undefined};
  c.state = gstState(c.state)?.name ?? c.state;
  const problem = clientProblem(c);
  if (problem) throw badInput(problem);
  return {...c, state: clientState(c)};
};

bookRoutes.get('/books/clients', async (req, res) => {
  res.json({data: await Client.find({userId: req.owner}).sort({name: 1}).limit(BOOKS.maxClients).lean()});
});

bookRoutes.post('/books/clients', validate(clientBody), async (req, res) => {
  const c = await createWithin(Client, {userId: req.owner}, BOOKS.maxClients, {
    ...cleanClient(req.body),
    userId: req.owner,
  });
  if (!c) throw conflict('TOO_MANY', `Up to ${BOOKS.maxClients} clients`);
  res.status(201).json({data: c});
});

bookRoutes.put('/books/clients/:id', validate(clientBody), async (req, res) => {
  const c = await ownClient(req, req.params.id);
  c.set(cleanClient(req.body));
  res.json({data: await c.save()});
});

bookRoutes.get('/books/clients/:id/statement', async (req, res) => {
  const c = await ownClient(req, req.params.id);
  res.json({data: {client: c, ...(await clientStatement(req.owner, String(c._id)))}});
});

// ── Invoices ──

bookRoutes.get('/books/invoices', async (req, res) => {
  const filter = {userId: req.owner, ...(isId(req.query.clientId) && {clientId: req.query.clientId})};
  const [invoices, items] = await Promise.all([
    Invoice.find(filter, {lines: 0, seller: 0}).sort({date: -1, createdAt: -1}).limit(500).lean(),
    openItems(req.owner),
  ]);
  const got = new Map(items.map((i) => [i.id, i.received]));
  res.json({data: invoices.map((i) => ({...i, received: got.get(String(i._id)) ?? 0}))});
});

bookRoutes.post(
  '/books/invoices',
  validate(
    z.object({
      clientId: z.string(),
      date: day,
      due: day.optional(),
      notes: text(500),
      lines: z
        .array(
          z.object({
            desc: z.string().trim().max(200),
            hsn: text(8),
            qty: z.number(),
            rate: z.number().int(),
            gst: z.number(),
          }),
        )
        .min(1)
        .max(BOOKS.maxLines),
    }),
  ),
  async (req, res) => {
    const seller = await Business.findById(req.owner).lean();
    if (!seller) throw conflict('NO_BUSINESS', 'Add your business details first');
    const client = await ownClient(req, req.body.clientId);
    const problem = req.body.lines.map(lineProblem).find(Boolean);
    if (problem) throw badInput(problem);
    if (req.body.due && req.body.due < req.body.date) throw badInput('The due date is before the invoice date');
    const {lines, totals} = invoiceTotals(req.body.lines, client.state === seller.state);
    const fy = financialYear(`${req.body.date}T12:00:00+05:30`);
    // Charged before the number is taken, so a refused charge never leaves a gap in the invoice series.
    const _id = new mongoose.Types.ObjectId();
    const ref = `invoice-${_id}`;
    await charge(req, {kind: 'invoice', ref, amount: await workPrice('invoice'), note: client.name});
    const n = await nextSeq(`black-inv-${req.owner}-${fy}`);
    const invoice = await Invoice.create({
      _id,
      userId: req.owner,
      number: `${seller.prefix}/${fy}/${String(n).padStart(4, '0')}`,
      fy,
      clientId: String(client._id),
      seller: {name: seller.name, gstin: seller.gstin, state: seller.state, address: seller.address},
      client: {name: client.name, gstin: client.gstin, state: client.state, address: client.address},
      date: req.body.date,
      due: req.body.due,
      lines,
      totals,
      notes: req.body.notes,
    }).catch(async (err) => {
      await uncharge(ref);
      throw err;
    });
    res.status(201).json({data: invoice});
  },
);

bookRoutes.get('/books/invoices/:id', async (req, res) => {
  const i = await ownInvoice(req, req.params.id);
  const received = (await openItems(req.owner)).find((x) => x.id === String(i._id))?.received ?? 0;
  res.json({data: {...i.toObject(), received}});
});

bookRoutes.post('/books/invoices/:id/cancel', async (req, res) => {
  const i = await ownInvoice(req, req.params.id);
  if (await Txn.exists({userId: req.owner, 'match.id': String(i._id)}))
    throw conflict('HAS_RECEIPTS', 'Money is matched to this invoice; unmatch it first');
  const done = await Invoice.findOneAndUpdate(
    {_id: i._id, status: 'issued'},
    {$set: {status: 'cancelled'}},
    {new: true},
  );
  if (!done) throw conflict('NOT_ISSUED', 'This invoice is already cancelled');
  res.json({data: done});
});

// ── Uploads ──

const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/csv'];

bookRoutes.get('/books/uploads', async (req, res) => {
  const uploads = await Upload.find({userId: req.owner}, {file: 0}).sort({createdAt: -1}).limit(300).lean();
  const counts = await Txn.aggregate([
    {$match: {userId: req.owner}},
    {$group: {_id: '$uploadId', lines: {$sum: 1}, matched: {$sum: {$cond: [{$ifNull: ['$match.id', false]}, 1, 0]}}}},
  ]);
  const by = new Map(counts.map((c) => [c._id, c]));
  res.json({
    data: uploads.map((u) => ({...u, lines: by.get(String(u._id))?.lines, matched: by.get(String(u._id))?.matched})),
  });
});

bookRoutes.post(
  '/books/uploads',
  validate(
    z.object({
      kind: z.enum(['sale', 'purchase', 'statement']),
      name: z.string().trim().min(1).max(120),
      type: z.enum(TYPES),
      data: z.string().max(7_000_000), // base64, about 5 MB
      clientId: z.string().optional(),
    }),
  ),
  async (req, res) => {
    const {kind, name, type, data, clientId} = req.body;
    if (type === 'text/csv' && kind !== 'statement') throw badInput('A CSV is read only as a bank statement');
    if (clientId) await ownClient(req, clientId);
    const bytes = Buffer.from(data, 'base64');
    if (!bytes.length) throw badInput('The file is empty');
    const upload = await Upload.create({
      userId: req.owner,
      kind,
      name,
      type,
      clientId: kind === 'sale' ? clientId : undefined,
      file: await sealFile(config.fileKey, bytes, 'black-books'),
    });
    const read = await readCharged(req, upload, bytes);
    res.status(201).json({data: {...read.toObject(), file: undefined}});
  },
);

/**
 * Reads a file; Pirento AI's reading is charged to a professional working for a client (once per file, read again
 * free), and given back when nothing could be read. A bank's CSV is read without AI and never charged.
 */
async function readCharged(req, upload, bytes) {
  const ai = !(upload.kind === 'statement' && /csv|text/.test(upload.type));
  const ref = `read-${upload._id}`;
  const charged = ai && (await charge(req, {kind: 'read', ref, amount: await workPrice('read'), note: upload.name}));
  const read = await readUpload(upload, bytes);
  if (charged && read.status !== 'read') await uncharge(ref);
  return read;
}

const noFile = (u) => {
  if (u.source) throw badInput('This row was imported from billing software; it has no file');
};

bookRoutes.post('/books/uploads/:id/read', async (req, res) => {
  const u = await ownUpload(req, req.params.id);
  noFile(u);
  if (await Txn.exists({uploadId: String(u._id), 'match.id': {$exists: true}}))
    throw conflict('HAS_MATCHES', 'Lines of this statement are matched; unmatch them before reading it again');
  const read = await readCharged(req, u, await openFile(config.fileKey, u.file));
  res.json({data: {...read.toObject(), file: undefined}});
});

// The person checks and corrects what was read; a sales copy is tied to its client here.
bookRoutes.put(
  '/books/uploads/:id',
  validate(
    z.object({
      clientId: z.string().nullable().optional(),
      bill: z
        .object({
          party: text(160),
          gstin: text(15),
          number: text(40),
          date: day.optional(),
          ...Object.fromEntries(
            ['taxable', 'cgst', 'sgst', 'igst', 'total'].map((k) => [k, z.number().int().min(0).optional()]),
          ),
        })
        .optional(),
    }),
  ),
  async (req, res) => {
    const u = await ownUpload(req, req.params.id);
    if (u.kind === 'statement') throw badInput('A statement has lines, not a bill');
    if (req.body.clientId) await ownClient(req, req.body.clientId);
    if (req.body.bill?.gstin && !isGstin(req.body.bill.gstin.toUpperCase()))
      throw badInput('That GSTIN is not in the right form');
    if (req.body.bill) {
      if (req.body.bill.total !== u.bill?.total && (await Txn.exists({'match.id': String(u._id)})))
        throw conflict('HAS_MATCHES', 'Money is matched to this bill; unmatch it before changing the total');
      u.bill = {...req.body.bill, gstin: req.body.bill.gstin?.toUpperCase()};
      u.status = 'read';
      u.reason = undefined;
    }
    if (req.body.clientId !== undefined && u.kind === 'sale') u.clientId = req.body.clientId ?? undefined;
    await u.save();
    res.json({data: {...u.toObject(), file: undefined}});
  },
);

bookRoutes.get('/books/uploads/:id/file', async (req, res) => {
  const u = await ownUpload(req, req.params.id);
  noFile(u);
  res.set('Content-Type', u.type);
  res.set('Content-Disposition', `attachment; filename="${u.name.replace(/[^\w.-]+/g, '_')}"`);
  res.send(await openFile(config.fileKey, u.file));
});

bookRoutes.delete('/books/uploads/:id', async (req, res) => {
  const u = await ownUpload(req, req.params.id);
  // A bill that statement lines pay goes back to unmatched lines; a statement takes its own lines with it.
  await Txn.updateMany({userId: req.owner, 'match.id': String(u._id)}, {$unset: {match: 1}});
  await Txn.deleteMany({uploadId: String(u._id)});
  await u.deleteOne();
  await dropFiles([u.file].filter(Boolean));
  res.json({data: {deleted: true}});
});

// ── Statement lines and matching ──

bookRoutes.get('/books/txns', async (req, res) => {
  const filter = {
    userId: req.owner,
    ...(isId(req.query.uploadId) && {uploadId: req.query.uploadId}),
    ...(req.query.open === '1' && {'match.id': {$exists: false}}),
  };
  const [txns, items] = await Promise.all([Txn.find(filter).sort({date: -1}).limit(1000).lean(), openItems(req.owner)]);
  res.json({data: {txns, items}});
});

bookRoutes.post('/books/match', validate(z.object({txnId: z.string(), itemId: z.string()})), async (req, res) => {
  const item = (await openItems(req.owner)).find((i) => i.id === req.body.itemId);
  if (!item) throw notFound('No invoice or bill of yours has this id');
  const txn = isId(req.body.txnId) && (await Txn.findOne({_id: req.body.txnId, userId: req.owner}).lean());
  if (!txn) throw notFound('No statement line of yours has this id');
  if ((txn.amount > 0 ? 'in' : 'out') !== item.side)
    throw badInput(txn.amount > 0 ? 'Money in pays a sales invoice' : 'Money out pays a purchase bill');
  if (Math.abs(txn.amount) > item.open) throw badInput('This is more than is still open on it');
  const done = await matchTxn(req.owner, txn._id, item, 'hand');
  if (!done) throw conflict('MATCHED', 'This line is already matched');
  res.json({data: done});
});

/** Puts a line no invoice or bill explains under an accounting head (rent, salaries …), or takes it off (null). */
bookRoutes.post('/books/txns/:id/head', validate(z.object({head: z.string().max(30).nullable()})), async (req, res) => {
  const txn = isId(req.params.id) && (await Txn.findOne({_id: req.params.id, userId: req.owner}).lean());
  if (!txn) throw notFound('No statement line of yours has this id');
  const {head} = req.body;
  const problem = head && headProblem(head, txn.amount);
  if (problem) throw badInput(problem);
  const done = await Txn.findOneAndUpdate(
    {_id: txn._id, userId: req.owner, 'match.id': {$exists: false}},
    head ? {$set: {head}} : {$unset: {head: 1}},
    {new: true},
  ).lean();
  if (!done) throw conflict('MATCHED', 'This line pays an invoice or bill; unmatch it first');
  res.json({data: done});
});

bookRoutes.post('/books/unmatch', validate(z.object({txnId: z.string()})), async (req, res) => {
  if (!isId(req.body.txnId)) throw notFound('No statement line of yours has this id');
  const done = await Txn.findOneAndUpdate(
    {_id: req.body.txnId, userId: req.owner},
    {$unset: {match: 1}},
    {new: true},
  ).lean();
  if (!done) throw notFound('No statement line of yours has this id');
  res.json({data: done});
});

bookRoutes.post('/books/match/auto', async (req, res) => {
  res.json({data: {matched: await autoMatch(req.owner)}});
});
