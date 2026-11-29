// The yearly credit agreement: Pirento Capital and the borrower, the limit, the insurance, collection and default,
// signed once with Aadhaar eSign on an e-stamp (Digio). It runs 12 months; renewal opens 30 days before the end,
// or sooner when the person's profile allows a higher limit.
import {AGREEMENT_MONTHS, RENEW_DAYS} from '@pirento/shared';
import {ApiError, callService, conflict, nextSeq} from '@pirento/shared/server';
import {config} from '../config.js';
import {Agreement, activeAgreement} from '../models/Agreement.js';
import {Insurance} from '../models/Insurance.js';
import {settings} from '../models/Settings.js';
import {documentStatus, signRequest} from './digio.js';
import {debit, rupees} from './money.js';
import {agreementEnding, agreementSigned} from './notices.js';
import {refresh} from './profile.js';
import {statementPdf} from './statement.js';

const DAY = 86_400_000;
const day = (d) =>
  new Date(d).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata'});

/** The agreement's words: what the page shows and what is signed. */
export function agreementLines({agreement, holder, settings: s, policyNo, now = new Date()}) {
  const fee = s.feeBps
    ? `${s.feeBps / 100}% of each settled amount${s.flatFee ? ` plus ${rupees(s.flatFee)}` : ''}`
    : 'none';
  return [
    `Pirento Capital - Credit agreement #${agreement.no}`,
    '',
    `Borrower: ${holder.name} (Bharat ID ${holder.bharatId})`,
    'Platform: Pirento Capital, Venturecore Solutions Private Limited',
    `Credit limit under this agreement: ${rupees(agreement.limit)}`,
    `Runs from the day it is signed for ${AGREEMENT_MONTHS} months (prepared ${day(now)}).`,
    `Credit insurance: policy ${policyNo}`,
    '',
    '1. Shops and people I know may give me goods or money on udhar through Pirento Capital. Pirento records,',
    '   checks and collects it; it does not lend me money itself.',
    '2. Nothing counts until I approve it with my Bharat ID PIN. My udhar in use never goes above the limit',
    '   above, nor above my Pirento credit limit on the day, nor above my insurance cover.',
    `3. Each month's approved udhar becomes one bill, due ${s.graceDays} days after the month ends. I agree it is`,
    '   taken from my Pirento wallet, or from my bank through my eNACH mandate if the wallet is short.',
    `4. If a bill stays unpaid ${s.defaultAfterDays} days after its due date it is a default: my Bharat ID may be`,
    '   suspended, and anyone who checks my profile sees it, until I pay.',
    '5. No interest is charged. Pirento takes its fee from the shop or lender who is paid: ' + fee + '.',
    '6. I keep credit insurance bought through Pirento Capital active, with cover at least what I owe.',
    '7. Bills above the eSign amount are signed again with Aadhaar eSign; smaller ones with my PIN.',
    '',
    'Signed with Aadhaar eSign through Digio, on an e-stamp.',
  ];
}

/** Whether a new agreement may be signed now: none in force, or ending soon, or a higher limit is allowed. */
export const canRenew = (current, profileLimit, now = new Date()) =>
  !current || new Date(current.endsAt) - now <= RENEW_DAYS * DAY || profileLimit > current.limit;

/** Sends the agreement for Aadhaar eSign, charging the fee once. Reuses one already waiting. */
export async function startAgreement(userId) {
  const holder = await callService(config.identityUrl, '/internal/capital-profile', {userId});
  if (holder.status !== 'approved') throw conflict('NEEDS_BHARAT_ID', 'Get your Bharat ID first');
  if (!holder.mobile) throw conflict('NO_MOBILE', 'Your Bharat ID has no mobile number to sign with');
  const waiting = await Agreement.findOne({userId, status: 'requested', 'sign.docId': {$exists: true}}).lean();
  if (waiting) return {id: waiting.sign.docId, token: waiting.sign.docToken, identifier: waiting.sign.identifier};

  const [p, s, current, policy] = await Promise.all([
    refresh(userId),
    settings(),
    activeAgreement(userId),
    Insurance.findOne({userId, status: 'active', expiresOn: {$gt: new Date()}})
      .sort({cover: -1})
      .lean(),
  ]);
  if (!policy) throw new ApiError(400, 'NEEDS_INSURANCE', 'Buy your credit insurance first; the agreement names it.');
  if (!p.limit) throw conflict('NO_LIMIT', 'Your profile has no credit limit yet');
  if (!canRenew(current, p.limit))
    throw conflict('AGREEMENT_ACTIVE', 'Your agreement is in force; renewal opens 30 days before it ends.');

  const a = await Agreement.create({
    no: await nextSeq('capital-agreement'),
    userId,
    limit: p.limit,
    fee: s.agreementFee,
    policyNo: policy.policyNo,
  });
  if (a.fee) {
    try {
      await debit(
        userId,
        a.fee,
        `capital-fee-agreement-${a._id}`,
        `Pirento Capital agreement #${a.no} (e-stamp and eSign)`,
      );
    } catch (err) {
      await Agreement.updateOne({_id: a._id}, {$set: {status: 'cancelled'}});
      throw err;
    }
  }
  const identifier = holder.mobile.replace(/^\+91/, '');
  const r = await signRequest({
    fileName: `Pirento-Capital-agreement-${a.no}.pdf`,
    pdf: statementPdf(agreementLines({agreement: a, holder, settings: s, policyNo: policy.policyNo})),
    signer: identifier,
    name: holder.name,
    reason: `Pirento Capital credit agreement #${a.no}`,
    callback: `capital-agreement-${a._id}`,
  });
  await Agreement.updateOne({_id: a._id}, {$set: {sign: {docId: r.id, docToken: r.token, identifier}}});
  return {id: r.id, token: r.token, identifier};
}

/** Once Digio says it is signed: in force for 12 months from now. */
export async function checkAgreement(userId, now = new Date()) {
  const a = await Agreement.findOne({userId, status: 'requested', 'sign.docId': {$exists: true}}).lean();
  if (!a) throw conflict('NOT_STARTED', 'Start the agreement first');
  if ((await documentStatus(a.sign.docId)) !== 'completed') return null;
  const endsAt = new Date(now);
  endsAt.setMonth(endsAt.getMonth() + AGREEMENT_MONTHS);
  const done = await Agreement.findOneAndUpdate(
    {_id: a._id, status: 'requested'},
    {$set: {status: 'signed', startsAt: now, endsAt}},
    {new: true},
  );
  if (done) agreementSigned(done);
  return done;
}

/** Tells people whose agreement ends within 30 days, and those whose agreement has just ended. */
export async function remindAgreements(now = new Date()) {
  const soon = await Agreement.find({
    status: 'signed',
    endsAt: {$gt: now, $lte: new Date(now.getTime() + RENEW_DAYS * DAY)},
  }).lean();
  const ended = await Agreement.find({
    status: 'signed',
    endsAt: {$lte: now, $gt: new Date(now.getTime() - DAY)},
  }).lean();
  for (const a of [...soon, ...ended]) {
    // A newer agreement already signed means there is nothing to tell.
    if (await Agreement.exists({userId: a.userId, status: 'signed', endsAt: {$gt: a.endsAt}})) continue;
    agreementEnding(a, a.endsAt <= now);
  }
}
