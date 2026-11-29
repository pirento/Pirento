// Finding a person by mobile, email or Bharat ID, the OTP they read out to prove it, and the tokenized profile a
// shop or lender sees afterwards: masked name and mobile, the last digits of the ID, the stage and what is safe.
import {maskBharatId, maskMobile, maskName, safeFor, stageName, toPhone} from '@pirento/shared';
import {ApiError, callService, conflict, notFound} from '@pirento/shared/server';
import {config} from '../config.js';
import {Check} from '../models/Check.js';
import {activeAgreement} from '../models/Agreement.js';
import {coverOf} from '../models/Insurance.js';
import {refresh} from './profile.js';
import {rupees} from './money.js';

const CODE_MINUTES = 10;
const ACT_MINUTES = 30;

async function find(by, value) {
  if (by === 'bharatId') {
    const r = await callService(config.identityUrl, '/internal/owner', {bharatId: value.replace(/\s/g, '')}).catch(
      () => null,
    );
    return r?.userId;
  }
  if (by === 'email') return (await callService(config.authUrl, '/internal/account-by-email', {email: value}))?.userId;
  const phone = toPhone(value);
  if (!phone) throw new ApiError(400, 'BAD_MOBILE', 'Enter a 10-digit mobile number');
  return (await callService(config.authUrl, '/internal/account-by-phone', {phone}))?.userId;
}

/** Finds the person and sends them a code (to their mobile when it can, else their email). Says only where it went. */
export async function startCheck(byUserId, purpose, by, value) {
  const targetId = await find(by, value.trim());
  if (!targetId) throw notFound('No Pirento account has that. Ask them to sign up and get their Bharat ID.');
  if (targetId === byUserId) throw conflict('SELF', 'That is your own account');
  const check = await Check.create({
    byUserId,
    purpose,
    targetId,
    channel: 'mobile',
    expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000),
  });
  const send = (channel) =>
    callService(config.authUrl, '/internal/codes/send', {
      userId: targetId,
      purpose: `capital-${check._id}`,
      channel,
      brand: 'Pirento Capital',
    });
  const sent = await send('mobile').catch(async (err) => {
    if (err.code !== 'NO_MOBILE') throw err;
    await Check.updateOne({_id: check._id}, {$set: {channel: 'email'}});
    return send('email');
  });
  // devCode only comes back off production (auth leaves it out there), for local tests.
  return {checkId: String(check._id), sentTo: sent.sentTo, ...(sent.devCode && {devCode: sent.devCode})};
}

/** Checks the code the person read out. A verified check lets its maker act for 30 minutes. */
export async function finishCheck(byUserId, checkId, code) {
  const check = await Check.findOne({_id: checkId, byUserId, verifiedAt: null});
  if (!check) throw notFound('This check has ended. Search again.');
  await callService(config.authUrl, '/internal/codes/check', {
    userId: check.targetId,
    purpose: `capital-${check._id}`,
    channel: check.channel,
    code,
  });
  check.verifiedAt = new Date();
  check.expiresAt = new Date(Date.now() + ACT_MINUTES * 60_000);
  await check.save();
  return check;
}

/** A verified, unexpired check of this maker's, or a refusal. */
export async function verifiedCheck(byUserId, checkId, purpose) {
  const check = await Check.findOne({
    _id: checkId,
    byUserId,
    purpose,
    verifiedAt: {$ne: null},
    expiresAt: {$gt: new Date()},
  }).lean();
  if (!check) throw new ApiError(400, 'CHECK_EXPIRED', 'Verify the person with an OTP again');
  return check;
}

/** What a shop or lender sees about a person: never their full details. */
export async function tokenized(userId, amount) {
  const [p, agreement, cover] = await Promise.all([refresh(userId), activeAgreement(userId), coverOf(userId)]);
  // What may still be given: the lowest of the profile's limit, the agreement's limit and the insurance cover.
  const left = agreement ? Math.max(0, Math.min(p.limit, agreement.limit, cover) - p.used) : 0;
  const view = {
    name: maskName(p.id.name),
    mobile: maskMobile(p.id.mobile),
    bharatId: maskBharatId(p.id.bharatId),
    idStatus: p.id.status,
    level: p.id.level, // basic: started at a shop, video KYC not done yet
    kycDone: p.id.kycDone,
    score: p.score,
    stage: p.stage,
    stageName: stageName(p.stage),
    safeUpTo: left,
    history: p.history,
    agreementUntil: agreement?.endsAt ?? null,
    insured: cover > 0,
    // The line everyone who checks this person sees while a default is unpaid.
    warning: p.history.defaults
      ? `Took ${rupees(p.lastDefault?.amount ?? 0)} and did not repay${p.lastDefault?.at ? ` (due ${new Date(p.lastDefault.at).toLocaleDateString('en-IN')})` : ''}.`
      : p.lastDefault?.repaidAt
        ? 'Defaulted before, repaid later.'
        : '',
  };
  if (amount) {
    const q = safeFor({stage: p.stage, limit: left, used: 0}, amount);
    view.quote = {amount, ...q, stageName: stageName(q.stage)};
  }
  return view;
}
