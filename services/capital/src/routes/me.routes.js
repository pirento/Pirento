// A signed-in person's own Capital: their credit profile, entries to approve, bills to sign and pay, their shops,
// bank auto-pay and insurance.
import {Router} from 'express';
import {z} from 'zod';
import {ApiError, badInput, callService, conflict, notFound, sealFile, validate} from '@pirento/shared/server';
import {config, mandateOn} from '../config.js';
import {checkEsign, documentOf, signWithPin, startEsign} from '../lib/bills.js';
import {collectOne} from '../lib/collect.js';
import {createMandate, mandateStatus} from '../lib/digio.js';
import {checkPin} from '../lib/money.js';
import {refresh, takeLimit} from '../lib/profile.js';
import {Bill} from '../models/Bill.js';
import {Entry} from '../models/Entry.js';
import {Insurance} from '../models/Insurance.js';
import {Link} from '../models/Link.js';
import {Loan} from '../models/Loan.js';
import {Mandate} from '../models/Mandate.js';
import {Merchant} from '../models/Merchant.js';
import {settings} from '../models/Settings.js';

export const meRoutes = Router();

const pin = z.string().regex(/^\d{6}$/, 'Enter your 6-digit Bharat ID PIN');
export const lendingOpen = () => {
  if (!config.lendingOn) throw new ApiError(503, 'CAPITAL_OFF', 'Pirento Capital is not open for udhar yet');
};

/** The person's whole Capital page in one call. */
meRoutes.get('/me', async (req, res) => {
  const userId = req.user.sub;
  const [profile, entries, bills, links, loans, mandate, insurance, merchant, s] = await Promise.all([
    refresh(userId),
    Entry.find({customerId: userId}).sort({createdAt: -1}).limit(100).lean(),
    Bill.find({$or: [{customerId: userId}, {payeeId: userId}]})
      .sort({createdAt: -1})
      .limit(60)
      .lean(),
    Link.find({customerId: userId, status: 'active'}).lean(),
    Loan.find({$or: [{lenderId: userId}, {borrowerId: userId}]})
      .sort({createdAt: -1})
      .limit(60)
      .lean(),
    Mandate.findOne({userId}, {token: 0}).lean(),
    Insurance.find({userId}, {file: 0}).sort({createdAt: -1}).lean(),
    Merchant.findOne({userId}).lean(),
    settings(),
  ]);
  const shopIds = [...new Set([...links.map((l) => l.merchantId), ...entries.map((e) => e.merchantId)])];
  const shops = Object.fromEntries(
    (await Merchant.find({_id: {$in: shopIds}}, {shopName: 1, city: 1}).lean()).map((m) => [String(m._id), m]),
  );
  const {id, ...rest} = profile;
  res.json({
    data: {
      lendingOn: config.lendingOn,
      mandateOn: mandateOn(),
      digio: {sdk: config.digio.sdk, environment: config.digio.environment},
      profile: {...rest, idStatus: id.status, kycDone: id.kycDone, bureau: 'expected'},
      entries: entries.map((e) => ({...e, shopName: shops[e.merchantId]?.shopName ?? 'A shop'})),
      bills: bills.map((b) => ({...b, mine: b.customerId === userId, shopName: shops[b.merchantId]?.shopName})),
      shops: links.map((l) => ({linkId: l._id, ...shops[l.merchantId], since: l.verifiedAt})),
      loans: loans.map((l) => ({...l, mine: l.lenderId === userId ? 'lent' : 'borrowed'})),
      mandate,
      insurance,
      merchant,
      settings: {
        esignAbove: s.esignAbove,
        insuranceAbove: s.insuranceAbove,
        graceDays: s.graceDays,
        feeBps: s.feeBps,
        flatFee: s.flatFee,
      },
    },
  });
});

/** Approve (with the PIN) or decline an entry a shop added. Approving takes the limit atomically. */
meRoutes.post(
  '/entries/:id/decide',
  validate(z.object({decision: z.enum(['approve', 'decline']), pin: pin.optional()})),
  async (req, res) => {
    lendingOpen();
    const userId = req.user.sub;
    const entry = await Entry.findOne({_id: req.params.id, customerId: userId, status: 'pending'}).catch(() => null);
    if (!entry) throw notFound('No entry of yours waits for this');
    if (req.body.decision === 'decline') {
      await Entry.updateOne({_id: entry._id, status: 'pending'}, {$set: {status: 'declined'}});
      return res.json({data: {status: 'declined'}});
    }
    if (!req.body.pin) throw badInput('Enter your Bharat ID PIN to approve');
    await checkPin(userId, req.body.pin);
    // Claimed first, so two taps never take the limit twice; the limit failing puts it back.
    const claimed = await Entry.updateOne(
      {_id: entry._id, status: 'pending'},
      {$set: {status: 'approved', approvedAt: new Date()}},
    );
    if (!claimed.modifiedCount) throw conflict('CHANGED', 'This entry was just decided');
    try {
      await takeLimit(userId, entry.amount);
    } catch (err) {
      await Entry.updateOne({_id: entry._id}, {$set: {status: 'pending'}, $unset: {approvedAt: 1}});
      throw err;
    }
    res.json({data: {status: 'approved'}});
  },
);

const ownBill = async (req) => {
  const bill = await Bill.findOne({_id: req.params.id, customerId: req.user.sub}).catch(() => null);
  if (!bill) throw notFound('No bill of yours has this number');
  return bill;
};

/** A bill's document: its lines and entries. */
meRoutes.get('/bills/:id', async (req, res) => {
  const bill = await Bill.findOne({_id: req.params.id, $or: [{customerId: req.user.sub}, {payeeId: req.user.sub}]})
    .lean()
    .catch(() => null);
  if (!bill) throw notFound('No bill of yours has this number');
  const {lines} = await documentOf(bill);
  res.json({data: {bill, lines}});
});

meRoutes.post('/bills/:id/sign', validate(z.object({pin})), async (req, res) => {
  await signWithPin(await ownBill(req), req.user.sub, req.body.pin);
  res.json({data: {status: 'signed'}});
});

meRoutes.post('/bills/:id/esign', async (req, res) => {
  const bill = await ownBill(req);
  if (bill.status !== 'open') throw conflict('CHANGED', 'This bill is already signed or settled');
  const r = await startEsign(bill);
  res.json({data: {id: r.id, token: r.token, identifier: r.identifier}});
});

meRoutes.post('/bills/:id/esign/check', async (req, res) => {
  res.json({data: {signed: await checkEsign(await ownBill(req))}});
});

/** Pays a bill from the wallet now, before its date or after a default (which lifts the Bharat ID hold). */
meRoutes.post('/bills/:id/pay', async (req, res) => {
  const bill = await ownBill(req);
  if (!['open', 'signed', 'defaulted'].includes(bill.status))
    throw conflict('CHANGED', 'This bill is not waiting for money');
  const result = await collectOne(bill);
  if (result === 'busy') throw conflict('BUSY', 'This bill is being collected just now. Look again in a minute.');
  if (result === 'short')
    throw new ApiError(400, 'INSUFFICIENT_BALANCE', 'Your wallet balance is too low. Add money and try again.');
  res.json({data: {result}});
});

/** Bank auto-pay: starts the eNACH mandate in Digio's SDK, or checks whether the bank registered it. */
meRoutes.post(
  '/mandate',
  validate(z.object({maxRupees: z.number().int().min(1000).max(1_000_000)})),
  async (req, res) => {
    lendingOpen();
    const userId = req.user.sub;
    const id = await callService(config.identityUrl, '/internal/capital-profile', {userId});
    if (id.status !== 'approved') throw conflict('NEEDS_BHARAT_ID', 'Get your Bharat ID first');
    const open = await Mandate.findOne({userId, status: {$in: ['requested', 'active']}}).lean();
    if (open?.status === 'active') throw conflict('MANDATE_ACTIVE', 'Your bank auto-pay is already set up');
    const r = await createMandate({
      userId,
      identifier: id.mobile.replace(/^\+91/, ''),
      name: id.name,
      maxAmount: req.body.maxRupees * 100,
    });
    await Mandate.updateOne(
      {userId},
      {$set: {digioId: r.id, token: r.token, maxAmount: req.body.maxRupees * 100, status: 'requested'}},
      {upsert: true},
    );
    res.json({data: {id: r.id, token: r.token, identifier: id.mobile.replace(/^\+91/, '')}});
  },
);

meRoutes.post('/mandate/check', async (req, res) => {
  const m = await Mandate.findOne({userId: req.user.sub});
  if (!m?.digioId) throw notFound('Set up bank auto-pay first');
  const r = await mandateStatus(m.digioId);
  await Mandate.updateOne({_id: m._id}, {$set: {status: r.status, ...(r.umrn && {umrn: r.umrn})}});
  res.json({data: {status: r.status}});
});

const MAX_FILE = 4 * 1024 * 1024;

/** Adds an insurance policy for the team to check. The document is sealed at rest. */
meRoutes.post(
  '/insurance',
  validate(
    z.object({
      insurer: z.string().trim().min(2).max(80),
      policyNo: z.string().trim().min(3).max(40),
      coverRupees: z.number().int().min(1000).max(100_000_000),
      expiresOn: z.coerce.date(),
      file: z.object({
        name: z.string().max(120),
        mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
        data: z.string().max(Math.ceil((MAX_FILE * 4) / 3) + 4),
      }),
    }),
  ),
  async (req, res) => {
    const {insurer, policyNo, coverRupees, expiresOn, file} = req.body;
    if (expiresOn <= new Date()) throw badInput('This policy has already expired');
    const plain = Buffer.from(file.data, 'base64');
    if (!plain.length || plain.length > MAX_FILE) throw badInput('The document must be a PDF or photo up to 4 MB');
    const sealed = await sealFile(config.fileKey, plain, 'capital-insurance');
    const doc = await Insurance.create({
      userId: req.user.sub,
      insurer,
      policyNo,
      cover: coverRupees * 100,
      expiresOn,
      file: {name: file.name, mimeType: file.mimeType, size: plain.length, ...sealed},
    });
    res.status(201).json({data: {_id: doc._id, status: doc.status}});
  },
);
