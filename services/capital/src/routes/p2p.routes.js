// P2P udhar between two people, no interest: the lender finds the borrower and verifies them with an OTP, offers an
// amount and a date; the borrower accepts (PIN, or Aadhaar eSign above the threshold) and the money moves wallet to
// wallet at once. The repayment is a bill collected on its date like any other.
import {Router} from 'express';
import {z} from 'zod';
import {feeOf} from '@pirento/shared';
import {ApiError, badInput, callService, conflict, nextSeq, notFound, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {checkEsign, startEsign} from '../lib/bills.js';
import {finishCheck, startCheck, tokenized, verifiedCheck} from '../lib/lookup.js';
import {transfer} from '../lib/money.js';
import {confirm} from '../lib/approve.js';
import {loanDecided, loanOffered} from '../lib/notices.js';
import {giveBack, takeLimit} from '../lib/profile.js';
import {Bill} from '../models/Bill.js';
import {Loan} from '../models/Loan.js';
import {settings} from '../models/Settings.js';
import {lendingOpen} from './me.routes.js';

export const p2pRoutes = Router();
const DAY = 86_400_000;

p2pRoutes.post(
  '/p2p/lookup',
  validate(z.object({by: z.enum(['mobile', 'email', 'bharatId']), value: z.string().trim().min(3).max(120)})),
  async (req, res) => {
    await lendingOpen();
    res.json({data: await startCheck(req.user.sub, 'p2p', req.body.by, req.body.value)});
  },
);

p2pRoutes.post(
  '/p2p/verify',
  validate(z.object({checkId: z.string().max(40), code: z.string().regex(/^\d{6}$/)})),
  async (req, res) => {
    const check = await finishCheck(req.user.sub, req.body.checkId, req.body.code);
    res.json({data: {checkId: check._id, profile: await tokenized(check.targetId)}});
  },
);

/** The lender offers: the borrower is told and decides. Nothing moves yet. */
p2pRoutes.post(
  '/p2p',
  validate(
    z.object({
      checkId: z.string().max(40),
      amountRupees: z.number().int().min(1).max(10_000_000),
      dueOn: z.coerce.date(),
      note: z.string().trim().max(140).default(''),
    }),
  ),
  async (req, res) => {
    await lendingOpen();
    const check = await verifiedCheck(req.user.sub, req.body.checkId, 'p2p');
    const lender = await callService(config.identityUrl, '/internal/capital-profile', {userId: req.user.sub});
    if (lender.level !== 'full')
      throw conflict('NEEDS_FULL_ID', 'Do your video KYC for a Full Bharat ID before giving P2P udhar');
    const days = (req.body.dueOn - Date.now()) / DAY;
    if (days < 1 || days > 366) throw badInput('Pick a repayment date between tomorrow and a year from now');
    const amount = req.body.amountRupees * 100;
    const view = await tokenized(check.targetId, amount);
    if (view.idStatus !== 'approved') throw conflict('ID_NOT_LIVE', 'This person has no live Bharat ID');
    if (!view.agreementUntil)
      throw conflict('NO_AGREEMENT', 'This person has not signed a Pirento Capital agreement yet');
    if (!view.quote.ok) throw conflict('OVER_LIMIT', `Safe up to ${view.safeUpTo / 100} rupees just now`);
    const loan = await Loan.create({
      no: await nextSeq('capital-loan'),
      lenderId: req.user.sub,
      borrowerId: check.targetId,
      amount,
      note: req.body.note,
      dueAt: req.body.dueOn,
    });
    loanOffered(loan);
    res.status(201).json({data: loan});
  },
);

const offeredToMe = async (req) => {
  const loan = await Loan.findOne({_id: req.params.id, borrowerId: req.user.sub, status: 'offered'}).catch(() => null);
  if (!loan) throw notFound('No offer to you waits with this number');
  return loan;
};

/**
 * Accepting: the limit is taken, the loan claimed offered → active in one conditional update, the money moved in one
 * wallet transaction, then the repayment bill made. Any failure before the money moved undoes the claim.
 */
async function activate(loan, sign) {
  const s = await settings();
  await takeLimit(loan.borrowerId, loan.amount);
  const won = await Loan.updateOne({_id: loan._id, status: 'offered'}, {$set: {status: 'active'}});
  if (!won.modifiedCount) {
    await giveBack(loan.borrowerId, loan.amount);
    throw conflict('CHANGED', 'This offer was just decided');
  }
  try {
    await transfer(
      loan.lenderId,
      loan.borrowerId,
      loan.amount,
      `p2p-give-${loan._id}`,
      `Pirento Capital P2P udhar #${loan.no}`,
    );
  } catch (err) {
    await Loan.updateOne({_id: loan._id, status: 'active'}, {$set: {status: 'offered'}});
    await giveBack(loan.borrowerId, loan.amount);
    if (err.code === 'INSUFFICIENT_BALANCE')
      throw new ApiError(400, 'LENDER_SHORT', 'The lender does not have this much in their wallet just now');
    throw err;
  }
  const bill = await Bill.create({
    no: await nextSeq('capital-bill'),
    kind: 'p2p',
    customerId: loan.borrowerId,
    payeeId: loan.lenderId,
    loanId: String(loan._id),
    total: loan.amount,
    fee: feeOf(loan.amount, s),
    dueAt: loan.dueAt,
    status: 'signed',
    sign: {...sign, at: new Date()},
  }).catch((err) => (err.code === 11000 ? Bill.findOne({kind: 'p2p', loanId: String(loan._id)}) : Promise.reject(err)));
  await Loan.updateOne({_id: loan._id}, {$set: {billId: String(bill._id)}});
  loanDecided({...loan.toObject(), status: 'active'});
}

/** Up to the eSign threshold: accept with the PIN. Or decline. */
p2pRoutes.post(
  '/p2p/:id/decide',
  validate(
    z.object({
      decision: z.enum(['accept', 'decline']),
      pin: z.string().max(6).optional(),
      dob: z.string().max(10).optional(),
    }),
  ),
  async (req, res) => {
    const loan = await offeredToMe(req);
    if (req.body.decision === 'decline') {
      await Loan.updateOne({_id: loan._id, status: 'offered'}, {$set: {status: 'declined'}});
      loanDecided({...loan.toObject(), status: 'declined'});
      return res.json({data: {status: 'declined'}});
    }
    await lendingOpen();
    const s = await settings();
    if (loan.amount > s.esignAbove)
      throw new ApiError(400, 'NEEDS_ESIGN', 'Udhar this big is accepted with Aadhaar eSign');
    const how = await confirm(req.user.sub, {...req.body, ua: req.get('user-agent')}, loan.amount, `p2p-${loan._id}`);
    await activate(loan, {method: how});
    res.json({data: {status: 'active'}});
  },
);

// Above the threshold the borrower signs the loan document first. The eSign rides on a draft bill-like record: the
// loan itself, with the same document maker the bills use.
const draftOf = (loan) => ({
  _id: loan._id,
  no: loan.no,
  kind: 'p2p',
  customerId: loan.borrowerId,
  payeeId: loan.lenderId,
  total: loan.amount,
  dueAt: loan.dueAt,
  sign: loan.sign,
});

p2pRoutes.post('/p2p/:id/esign', async (req, res) => {
  await lendingOpen();
  const loan = await offeredToMe(req);
  const r = await startEsign(draftOf(loan.toObject()));
  if (r.sign) await Loan.updateOne({_id: loan._id}, {$set: {sign: r.sign}});
  res.json({data: {id: r.id, token: r.token, identifier: r.identifier}});
});

p2pRoutes.post('/p2p/:id/esign/check', async (req, res) => {
  const loan = await offeredToMe(req);
  if (!(await checkEsign(draftOf(loan.toObject())).catch(() => false))) return res.json({data: {signed: false}});
  await activate(loan, {method: 'esign', docId: loan.sign?.docId});
  res.json({data: {signed: true}});
});

/** The lender takes back an offer the borrower has not decided yet. */
p2pRoutes.post('/p2p/:id/cancel', async (req, res) => {
  const done = await Loan.updateOne(
    {_id: req.params.id, lenderId: req.user.sub, status: 'offered'},
    {$set: {status: 'cancelled'}},
  ).catch(() => ({modifiedCount: 0}));
  if (!done.modifiedCount) throw conflict('CHANGED', 'This offer is no longer open');
  res.json({data: {status: 'cancelled'}});
});
