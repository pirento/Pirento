// Filing returns from Pirento Black, on the books in req.owner (one's own, or a client's for a professional).
// Income tax: the taxpayer adds Pirento's ERI with the department's OTP, the department's prefill comes back to check,
// the return is worked out on the server (incomeTax) and submitted, then e-verified with an Aadhaar OTP. GST: the
// taxpayer opens a GSP session with GSTN's OTP, the month's GSTR-1 or GSTR-3B from the books is saved and submitted,
// then filed with the EVC OTP; the ARN comes back. Each filing is paid once it is submitted: from the wallet (ref
// black-file-<id>, invoiced), or on a professional's daily bill; if the provider refuses, it is given back.
import {Router} from 'express';
import {z} from 'zod';
import {GSTIN_RE, PAN_RE, TAX_INPUTS, financialYear, gstr3bJson, incomeTax} from '@pirento/shared';
import {ApiError, badInput, conflict, decrypt, encrypt, isId, notFound, validate} from '@pirento/shared/server';
import {config, eriOn, gspOn} from '../config.js';
import {gstn, itd} from '../lib/filers.js';
import {filingNews} from '../lib/notices.js';
import {charge, uncharge, workPrice} from '../lib/practice.js';
import {credit, debit} from '../lib/wallet.js';
import {Filing} from '../models/Filing.js';
import {gstMonth} from './reports.routes.js';

export const filingRoutes = Router();

const seal = (s) =>
  Object.values(encrypt(config.fileKey, Buffer.from(s)))
    .map((b) => b.toString('base64'))
    .join('.');
const unseal = (s) => {
  const [iv, tag, data] = s.split('.').map((x) => Buffer.from(x, 'base64'));
  return decrypt(config.fileKey, {iv, tag, data}).toString();
};
const ayOf = (fy) => `20${Number(fy.slice(0, 2)) + 1}-${Number(fy.slice(3)) + 1}`; // '26-27' → '2027-28'
const periodOf = (month) => `${month.slice(5)}${month.slice(0, 4)}`;
const view = (f) => {
  const {token, txnId, returnToken, dob, ...rest} = f.toObject?.() ?? f;
  const masked = rest.kind === 'itr' && !rest.outside;
  return {...rest, idNo: masked ? `${rest.idNo.slice(0, 2)}XXXXX${rest.idNo.slice(-3)}` : rest.idNo};
};
const NAMES = {itr: 'Income tax return', gstr1: 'GSTR-1', gstr3b: 'GSTR-3B'};

filingRoutes.get('/filings', async (req, res) => {
  const list = await Filing.find({owner: req.owner}).sort({createdAt: -1}).limit(100).lean();
  res.json({data: {filings: list.map(view), eri: eriOn(), gsp: gspOn()}});
});

async function open(req, fields) {
  // A refused or abandoned filing frees its period; anything else stays one per period.
  await Filing.updateMany(
    {owner: req.owner, kind: fields.kind, period: fields.period, status: {$in: ['consent', 'ready']}},
    {$set: {open: false, status: 'failed', reason: 'Started again'}},
  );
  try {
    return await Filing.create({...fields, owner: req.owner, userId: req.user.sub, by: req.pro?._id});
  } catch (err) {
    if (err.code === 11000) throw conflict('FILED', `${NAMES[fields.kind]} for this period is already being filed`);
    throw err;
  }
}

/**
 * A return filed outside Pirento (on the portal, by the team, by someone else) marked filed here, so the books and a
 * professional's tracker count it. No money moves; it may be taken back while it is the only record of that period.
 */
filingRoutes.post(
  '/filings/outside',
  validate(
    z.object({
      kind: z.enum(['itr', 'gstr1', 'gstr3b']),
      period: z.string().regex(/^(\d{2}-\d{2}|\d{4}-(0[1-9]|1[0-2]))$/),
      ack: z.string().trim().max(40).optional(),
    }),
  ),
  async (req, res) => {
    const {kind, period, ack} = req.body;
    if ((kind === 'itr') !== /^\d{2}-\d{2}$/.test(period))
      throw badInput(kind === 'itr' ? 'Give the financial year as 25-26' : 'Give the month as 2026-11');
    const f = await open(req, {kind, period, idNo: '—', outside: true, status: 'filed', ack, filedAt: new Date()});
    res.status(201).json({data: view(f)});
  },
);

/** Income tax: asks the department to text the taxpayer the OTP that adds Pirento's ERI. */
filingRoutes.post(
  '/filings/itr',
  validate(
    z.object({
      pan: z.string().trim().toUpperCase(),
      dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      fy: z.string().regex(/^\d{2}-\d{2}$/),
    }),
  ),
  async (req, res) => {
    const {pan, dob, fy} = req.body;
    if (!PAN_RE.test(pan)) throw badInput('Give the PAN (10 letters and digits)');
    if (fy >= financialYear(new Date())) throw badInput('A return is filed after its year ends');
    const f = await open(req, {kind: 'itr', period: fy, idNo: pan, dob});
    try {
      const {txnId} = await itd.addClient({pan, dob});
      await Filing.updateOne({_id: f._id}, {$set: {txnId}});
    } catch (err) {
      await Filing.updateOne({_id: f._id}, {$set: {status: 'failed', open: false, reason: err.message}});
      throw err;
    }
    res.status(201).json({data: view(await Filing.findById(f._id))});
  },
);

/** GST: asks GSTN to text the OTP that opens a session for this GSTIN. */
filingRoutes.post(
  '/filings/gst',
  validate(
    z.object({
      gstin: z.string().trim().toUpperCase(),
      username: z.string().trim().min(1).max(60),
      pan: z.string().trim().toUpperCase(),
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      form: z.enum(['gstr1', 'gstr3b']),
    }),
  ),
  async (req, res) => {
    const {gstin, username, pan, month, form} = req.body;
    if (!GSTIN_RE.test(gstin)) throw badInput('Give the GSTIN (15 letters and digits)');
    if (!PAN_RE.test(pan)) throw badInput('Give the authorised signatory’s PAN');
    const g = await gstMonth(req.owner, month);
    if (g.gstin !== gstin) throw badInput('This GSTIN is not the one in these books’ business details');
    const f = await open(req, {kind: form, period: month, idNo: gstin, pan});
    try {
      const {txnId} = await gstn.otp({gstin, username});
      await Filing.updateOne({_id: f._id}, {$set: {txnId}});
    } catch (err) {
      await Filing.updateOne({_id: f._id}, {$set: {status: 'failed', open: false, reason: err.message}});
      throw err;
    }
    res.status(201).json({data: view(await Filing.findById(f._id))});
  },
);

const mine = async (req) => {
  const f = isId(req.params.id) && (await Filing.findOne({_id: req.params.id, owner: req.owner}));
  if (!f) throw notFound('No filing on these books has this id');
  return f;
};

// Rupees from the department's prefill into the computation's inputs (paise); anything else is dropped.
const fromPrefill = (p) =>
  Object.fromEntries(TAX_INPUTS.filter((k) => Number(p?.[k]) > 0).map((k) => [k, Math.round(Number(p[k]) * 100)]));

/** The OTP the taxpayer read out: adds the ERI or opens the GST session; after submitting, verifies or files. */
filingRoutes.post('/filings/:id/otp', validate(z.object({otp: z.string().regex(/^\d{4,8}$/)})), async (req, res) => {
  const f = await mine(req);
  const {otp} = req.body;
  if (f.status === 'consent') {
    if (f.kind === 'itr') {
      await itd.verifyClient({txnId: f.txnId, otp});
      const prefill = fromPrefill(await itd.prefill({pan: f.idNo, ay: ayOf(f.period)}).catch(() => ({})));
      await Filing.updateOne({_id: f._id, status: 'consent'}, {$set: {status: 'ready', prefill}, $unset: {txnId: 1}});
    } else {
      const {token, expiresIn} = await gstn.token({txnId: f.txnId, otp});
      await Filing.updateOne(
        {_id: f._id, status: 'consent'},
        {
          $set: {status: 'ready', token: seal(token), tokenUntil: new Date(Date.now() + expiresIn * 1000)},
          $unset: {txnId: 1},
        },
      );
    }
  } else if (f.status === 'submitted') {
    const {ack} =
      f.kind === 'itr'
        ? await itd.everify({txnId: f.txnId, otp})
        : await gstn.file({
            form: f.kind,
            gstin: f.idNo,
            period: periodOf(f.period),
            txnId: f.txnId,
            otp,
            token: unseal(f.token),
          });
    const done = await Filing.findOneAndUpdate(
      {_id: f._id, status: 'submitted'},
      {$set: {status: 'filed', ack, filedAt: new Date()}, $unset: {txnId: 1, token: 1, dob: 1}},
      {new: true},
    );
    if (done)
      filingNews(
        done,
        'Filed',
        `${NAMES[done.kind]} for ${done.period}: ${done.kind === 'itr' ? 'acknowledgement' : 'ARN'} ${ack}.`,
      );
  } else throw conflict('NOT_NOW', 'This filing is not waiting for an OTP');
  res.json({data: view(await Filing.findById(f._id))});
});

/** Sends the OTP again for the step the filing is on. */
filingRoutes.post('/filings/:id/resend', async (req, res) => {
  const f = await mine(req);
  let txnId;
  if (f.status === 'consent')
    ({txnId} =
      f.kind === 'itr'
        ? await itd.addClient({pan: f.idNo, dob: f.dob})
        : await gstn.otp({gstin: f.idNo, username: req.body?.username ?? ''}));
  else if (f.status === 'submitted')
    ({txnId} =
      f.kind === 'itr'
        ? await itd.everifyStart({pan: f.idNo, token: f.returnToken})
        : await gstn.evcStart({
            form: f.kind,
            gstin: f.idNo,
            period: periodOf(f.period),
            pan: f.pan,
            token: unseal(f.token),
          }));
  else throw conflict('NOT_NOW', 'This filing is not waiting for an OTP');
  await Filing.updateOne({_id: f._id}, {$set: {txnId}});
  res.json({data: {sent: true}});
});

const itrBody = z.object({
  input: z.record(z.string(), z.union([z.number().int().min(0).max(1e13), z.boolean(), z.string().max(10)])),
  regime: z.enum(['new', 'old']),
});

/**
 * Submits the return: worked out again on the server from the inputs, paid, then sent to the provider and the
 * verification OTP asked for. A refusal gives the money back and leaves the filing ready to correct and send again.
 */
filingRoutes.post('/filings/:id/submit', async (req, res) => {
  const f = await mine(req);
  let body = null;
  let summary;
  if (f.kind === 'itr') {
    const parsed = itrBody.safeParse(req.body);
    if (!parsed.success) throw badInput('Send the figures and the regime');
    const r = incomeTax(parsed.data.input);
    const t = r[parsed.data.regime];
    summary = {
      regime: parsed.data.regime,
      form: r.form,
      totalIncome: t.totalIncome,
      tax: t.tax,
      paid: t.paid,
      balance: t.balance,
    };
    if (t.balance > 0)
      throw badInput(
        'Pay the tax left (self-assessment tax on the portal, challan 280) and add it under Tax already paid first',
      );
    body = {
      pan: f.idNo,
      ay: ayOf(f.period),
      form: r.form,
      regime: parsed.data.regime,
      computation: t,
      input: parsed.data.input,
    };
  } else {
    if (!f.tokenUntil || f.tokenUntil < new Date()) {
      await Filing.updateOne({_id: f._id, status: 'ready'}, {$set: {status: 'consent'}, $unset: {token: 1}});
      throw new ApiError(409, 'SESSION_ENDED', 'The GST session has ended. Ask for a new OTP.');
    }
    const g = await gstMonth(f.owner, f.period);
    if (f.kind === 'gstr1' && g.gstr1.problems.length) throw badInput(`Fix these first: ${g.gstr1.problems[0]}`);
    body = f.kind === 'gstr1' ? g.gstr1.json : gstr3bJson({gstin: f.idNo, month: f.period, g3b: g.gstr3b});
    summary = f.kind === 'gstr1' ? g.gstr1.summary : g.gstr3b;
  }

  const price = await workPrice(f.kind === 'itr' ? 'itrFile' : 'gstFile');
  const claimed = await Filing.findOneAndUpdate(
    {_id: f._id, status: 'ready'},
    {$set: {status: 'paying', summary, price, form: summary.form, regime: summary.regime}, $inc: {tries: 1}},
    {new: true},
  );
  if (!claimed) throw conflict('NOT_READY', 'This filing is not ready to submit');
  // A try the provider refused was given back under its own refs; the next try pays under new ones.
  const ref = `black-file-${f._id}${claimed.tries > 1 ? `-${claimed.tries}` : ''}`;
  const back = async (err) => {
    if (price && req.pro) await uncharge(ref).catch(() => {});
    else if (price && !req.pro)
      await credit(req.user.sub, price, `refund-${ref}`, `${NAMES[f.kind]}: not filed`).catch(() => {});
    await Filing.updateOne(
      {_id: f._id, status: 'paying'},
      {$set: {status: 'ready', reason: err.message.slice(0, 300)}},
    );
    throw err;
  };
  if (price) {
    if (req.pro)
      await charge(req, {
        kind: f.kind === 'itr' ? 'itrFile' : 'gstFile',
        ref,
        amount: price,
        note: `${NAMES[f.kind]} ${f.period}`,
      }).catch(async (err) => {
        await Filing.updateOne({_id: f._id, status: 'paying'}, {$set: {status: 'ready'}});
        throw err;
      });
    else
      await debit(req.user.sub, price, ref, `${NAMES[f.kind]} ${f.period} · Pirento Black`).catch(async (err) => {
        await Filing.updateOne({_id: f._id, status: 'paying'}, {$set: {status: 'ready'}});
        throw err;
      });
  }
  let next;
  try {
    if (f.kind === 'itr') {
      const {token} = await itd.submit(body);
      const {txnId} = await itd.everifyStart({pan: f.idNo, token});
      next = {returnToken: token, txnId};
    } else {
      const g = {form: f.kind, gstin: f.idNo, period: periodOf(f.period), token: unseal(f.token)};
      await gstn.save({...g, data: body});
      await gstn.submit(g);
      next = {txnId: (await gstn.evcStart({...g, pan: f.pan})).txnId};
    }
  } catch (err) {
    return back(err);
  }
  await Filing.updateOne(
    {_id: f._id, status: 'paying'},
    {$set: {status: 'submitted', charged: Boolean(price), ...next}, $unset: {reason: 1}},
  );
  res.json({data: view(await Filing.findById(f._id))});
});

/** A filing not yet submitted may be dropped; its period is free again. */
filingRoutes.delete('/filings/:id', async (req, res) => {
  const f = await mine(req);
  const r = await Filing.updateOne(
    {_id: f._id, $or: [{status: {$in: ['consent', 'ready']}}, {outside: true}]},
    {$set: {status: 'failed', open: false, reason: 'Stopped'}, $unset: {token: 1, prefill: 1, dob: 1}},
  );
  if (!r.modifiedCount) throw conflict('NOT_NOW', 'A submitted return cannot be stopped from here');
  res.json({data: {stopped: true}});
});
