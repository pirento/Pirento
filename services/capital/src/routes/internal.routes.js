// Called by other services only. Account deletion is refused while the person owes, is owed, or holds an open offer;
// otherwise their Capital data goes, and bills stay as the ledger, tied only to the anonymous account id.
import {Router} from 'express';
import {z} from 'zod';
import {conflict, exportRoute, requireInternal, validate} from '@pirento/shared/server';
import {Insurance} from '../models/Insurance.js';
import {makeMonthBills} from '../lib/bills.js';
import {overview} from './staff.routes.js';
import {runCollection} from '../lib/collect.js';
import {remindAgreements} from '../lib/agreement.js';
import {Bill} from '../models/Bill.js';
import {Check} from '../models/Check.js';
import {Entry} from '../models/Entry.js';
import {Agreement} from '../models/Agreement.js';
import {Link} from '../models/Link.js';
import {Loan} from '../models/Loan.js';
import {Mandate} from '../models/Mandate.js';
import {CapitalDevice} from '../models/CapitalDevice.js';
import {Merchant} from '../models/Merchant.js';
import {MerchantMember} from '../models/MerchantMember.js';
import {Profile} from '../models/Profile.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

/** The person's own records for their data download (auth's /auth/me/export). */
exportRoute(internalRoutes, (userId) => ({
  profile: Profile.find({userId}),
  agreements: Agreement.find({userId}),
  insurance: Insurance.find({userId}),
  entries: Entry.find({customerId: userId}),
  bills: Bill.find({customerId: userId}),
  loans: Loan.find({$or: [{lenderId: userId}, {borrowerId: userId}]}),
  shop: Merchant.find({userId}),
}));

const OPEN = ['open', 'signed', 'collecting', 'defaulted'];
const user = validate(z.object({userId: z.string().min(1).max(40)}));

internalRoutes.post('/internal/forget', user, async (req, res) => {
  const {userId} = req.body;
  if (await Bill.exists({$or: [{customerId: userId}, {payeeId: userId}], status: {$in: OPEN}}))
    throw conflict('CAPITAL_OPEN', 'A Pirento Capital bill is still open. Settle it before deleting the account.');
  if (await Entry.exists({customerId: userId, status: 'approved', billId: null}))
    throw conflict('CAPITAL_OPEN', 'This month’s Pirento Capital udhar is not billed yet. Settle it before deleting.');
  const shop = await Merchant.findOne({userId}, {_id: 1}).lean();
  await Promise.all([
    // Policies and agreements stay as records (the insurer's and the signed contract), ended where still running.
    Agreement.updateMany({userId, status: 'requested'}, {$set: {status: 'cancelled'}}),
    Mandate.deleteMany({userId}),
    CapitalDevice.deleteMany({userId}),
    Profile.deleteMany({userId}),
    Check.deleteMany({$or: [{byUserId: userId}, {targetId: userId}]}),
    Link.deleteMany({$or: [{customerId: userId}, ...(shop ? [{merchantId: String(shop._id)}] : [])]}),
    Entry.deleteMany({customerId: userId, status: {$in: ['pending', 'declined', 'cancelled']}}),
    Loan.updateMany(
      {$or: [{lenderId: userId}, {borrowerId: userId}], status: 'offered'},
      {$set: {status: 'cancelled'}},
    ),
    Merchant.deleteMany({userId}),
    // Their place on a business's team, and a deleted owner's whole team.
    MerchantMember.deleteMany({$or: [{userId}, ...(shop ? [{merchantId: String(shop._id)}] : [])]}),
  ]);
  res.json({data: {forgotten: true}});
});

/** Pirento AI's look at a person's own Capital: stage, limit, and the next bill. No other person's details. */
internalRoutes.post('/internal/assistant', user, async (req, res) => {
  const {userId} = req.body;
  const [p, next] = await Promise.all([
    Profile.findOne({userId}).lean(),
    Bill.findOne({customerId: userId, status: {$in: OPEN}})
      .sort({dueAt: 1})
      .lean(),
  ]);
  res.json({
    data: {
      score: p?.score ?? null,
      stage: p?.stage ?? null,
      limitRupees: (p?.limit ?? 0) / 100,
      usedRupees: (p?.used ?? 0) / 100,
      nextBill: next && {no: next.no, rupees: next.total / 100, dueAt: next.dueAt, status: next.status},
    },
  });
});

/** Runs the month-end bills and the collection as at a given time, the way the hourly jobs do (tests use it). */
internalRoutes.post('/internal/run-jobs', validate(z.object({at: z.coerce.date()})), async (req, res) => {
  const made = await makeMonthBills(req.body.at);
  await runCollection(req.body.at);
  await remindAgreements(req.body.at);
  res.json({data: {made}});
});

/** Pirento AI's admin answers: the Capital desk's numbers (counts and totals; no people). */
internalRoutes.post('/internal/staff-summary', async (_req, res) => res.json({data: await overview()}));
