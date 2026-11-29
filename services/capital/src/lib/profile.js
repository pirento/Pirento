// A person's credit profile, worked out fresh from Bharat ID, the wallet and their Capital history, and the limit
// taken and given back atomically.
import {creditScore} from '@pirento/shared';
import {ApiError, callService} from '@pirento/shared/server';
import {config} from '../config.js';
import {Bill} from '../models/Bill.js';
import {activeAgreement} from '../models/Agreement.js';
import {coverOf, insured} from '../models/Insurance.js';
import {Profile} from '../models/Profile.js';
import {settings} from '../models/Settings.js';

const DAY = 86_400_000;

/** Paid on time, paid late, unpaid defaults and repaid defaults, from the person's own bills. */
export async function historyOf(customerId) {
  const bills = await Bill.find(
    {customerId, status: {$in: ['paid', 'defaulted']}},
    {status: 1, dueAt: 1, paidAt: 1, defaultedAt: 1},
  ).lean();
  const h = {onTime: 0, late: 0, defaults: 0, repaidDefaults: 0};
  for (const b of bills) {
    if (b.status === 'defaulted') h.defaults++;
    else if (b.defaultedAt) h.repaidDefaults++;
    else if (b.paidAt - b.dueAt <= DAY) h.onTime++;
    else h.late++;
  }
  return h;
}

/** Works the score out again and saves it, keeping `used`. */
export async function refresh(userId) {
  const [id, wallet, history, cover, s] = await Promise.all([
    callService(config.identityUrl, '/internal/capital-profile', {userId}),
    callService(config.walletUrl, '/internal/capital-history', {userId}).catch(() => ({})),
    historyOf(userId),
    insured(userId),
    settings(),
  ]);
  const p = creditScore({id, wallet, history, insured: cover}, s);
  let doc = await Profile.findOneAndUpdate(
    {userId},
    {$set: {...p, refreshedAt: new Date()}},
    {upsert: true, new: true, setDefaultsOnInsert: true},
  ).lean();
  // A point in the history only when the score or stage moved (two copies at once may add one twice; harmless).
  const last = doc.history?.at(-1);
  if (!last || last.score !== p.score || last.stage !== p.stage) {
    doc = await Profile.findOneAndUpdate(
      {userId},
      {$push: {history: {$each: [{at: new Date(), score: p.score, stage: p.stage}], $slice: -30}}},
      {new: true},
    ).lean();
  }
  return {...doc, id, history};
}

/**
 * Takes `amount` of the limit in one conditional update, so two approvals at once can never pass it. The person
 * needs an agreement in force and insurance covering what they will owe; the agreement's limit caps it too.
 */
export async function takeLimit(userId, amount) {
  const [p, agreement, cover] = await Promise.all([refresh(userId), activeAgreement(userId), coverOf(userId)]);
  if (!agreement)
    throw new ApiError(
      400,
      'NEEDS_AGREEMENT',
      'Sign your Pirento Capital credit agreement first (Capital → Agreement).',
    );
  if (p.used + amount > cover)
    throw new ApiError(
      400,
      'NEEDS_INSURANCE',
      'Your credit insurance does not cover this much. Add cover in Capital → Insurance.',
    );
  const cap = Math.min(agreement.limit, cover);
  const taken = await Profile.updateOne(
    {userId, $expr: {$and: [{$lte: [{$add: ['$used', amount]}, '$limit']}, {$lte: [{$add: ['$used', amount]}, cap]}]}},
    {$inc: {used: amount}},
  );
  if (!taken.modifiedCount) throw new ApiError(400, 'OVER_LIMIT', 'This is more than the credit limit allows just now');
}

/** Gives the limit back once a bill is paid. Never below zero. */
export const giveBack = (userId, amount) =>
  Profile.updateOne({userId}, [{$set: {used: {$max: [0, {$subtract: ['$used', amount]}]}}}]);
