// A signed-in person's own Capital: their credit profile, entries to approve, bills to sign and pay, their shops,
// bank auto-pay, credit insurance bought through Pirento, and the yearly credit agreement.
import {Router} from 'express';
import {z} from 'zod';
import {ApiError, badInput, callService, conflict, notFound, validate} from '@pirento/shared/server';
import {config, insurerOn, mandateOn} from '../config.js';
import {checkEsign, documentOf, signWithPin, startEsign} from '../lib/bills.js';
import {collectOne} from '../lib/collect.js';
import {createMandate, mandateStatus} from '../lib/digio.js';
import {checkPin} from '../lib/money.js';
import {refresh, takeLimit} from '../lib/profile.js';
import {Bill} from '../models/Bill.js';
import {Entry} from '../models/Entry.js';
import {Agreement, activeAgreement} from '../models/Agreement.js';
import {Insurance} from '../models/Insurance.js';
import {agreementLines, canRenew, checkAgreement, startAgreement} from '../lib/agreement.js';
import {buy, quoteFor, settlePending} from '../lib/insurance.js';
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
  await settlePending(userId);
  const [profile, entries, bills, links, loans, mandate, insurance, merchant, s, agreement, agreements] =
    await Promise.all([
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
      Insurance.find({userId}).sort({createdAt: -1}).limit(20).lean(),
      Merchant.findOne({userId}).lean(),
      settings(),
      activeAgreement(userId),
      Agreement.find({userId, status: 'signed'}, {sign: 0}).sort({startsAt: -1}).limit(10).lean(),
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
      insurerOn: insurerOn(),
      agreement,
      agreements,
      canSign: canRenew(agreement, profile.limit),
      merchant,
      settings: {
        esignAbove: s.esignAbove,
        agreementFee: s.agreementFee,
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

/** A year of credit cover: the premium the insurer asks, before buying. */
meRoutes.get('/insurance/quote', async (req, res) => {
  const cover = Math.round(Number(req.query.coverRupees) * 100);
  if (!Number.isInteger(cover) || cover < 100_000 || cover > 10_000_000_000)
    throw badInput('Pick cover between ₹1,000 and ₹10 crore');
  res.json({data: await quoteFor(req.user.sub, cover)});
});

/** Buys the quoted cover: the premium from the wallet, confirmed with the Bharat ID PIN. */
meRoutes.post('/insurance', validate(z.object({quoteId: z.string().min(1).max(80), pin})), async (req, res) => {
  await checkPin(req.user.sub, req.body.pin);
  const policy = await buy(req.user.sub, req.body.quoteId);
  res.status(policy.status === 'active' ? 201 : 202).json({data: policy});
});

/** The yearly credit agreement: the words to read, then Aadhaar eSign with an e-stamp on Digio. */
meRoutes.get('/agreement', async (req, res) => {
  const userId = req.user.sub;
  const [holder, s, p, policy] = await Promise.all([
    callService(config.identityUrl, '/internal/capital-profile', {userId}),
    settings(),
    refresh(userId),
    Insurance.findOne({userId, status: 'active', expiresOn: {$gt: new Date()}})
      .sort({cover: -1})
      .lean(),
  ]);
  const draft = {no: 'to be numbered', limit: p.limit};
  res.json({
    data: {
      lines: agreementLines({agreement: draft, holder, settings: s, policyNo: policy?.policyNo ?? '—'}),
      fee: s.agreementFee,
    },
  });
});

meRoutes.post('/agreement', async (req, res) => {
  lendingOpen();
  res.json({data: await startAgreement(req.user.sub)});
});

meRoutes.post('/agreement/check', async (req, res) => {
  res.json({data: {signed: Boolean(await checkAgreement(req.user.sub))}});
});
