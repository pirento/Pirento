// Bills: at the start of each India month, one per shop and customer for what they approved last month; one per P2P
// loan when it is accepted. Each is signed by the payer: the Bharat ID PIN up to the eSign threshold, Aadhaar eSign
// with an e-stamp on Digio above it.
import {feeOf} from '@pirento/shared';
import {ApiError, callService, conflict, lastIndiaMonth, nextSeq} from '@pirento/shared/server';
import {config} from '../config.js';
import {Bill} from '../models/Bill.js';
import {Entry} from '../models/Entry.js';
import {Link} from '../models/Link.js';
import {Merchant} from '../models/Merchant.js';
import {settings} from '../models/Settings.js';
import {documentStatus, signRequest} from './digio.js';
import {confirm} from './approve.js';
import {billReady} from './notices.js';
import {statementLines, statementPdf} from './statement.js';

const DAY = 86_400_000;

/** The due date: `graceDays` (kept to 3–5) after the month ends. */
export const dueAfter = (monthEnd, graceDays) =>
  new Date(monthEnd.getTime() + Math.min(5, Math.max(3, graceDays)) * DAY);

/** Makes last month's bills that are not made yet. Safe on every copy: one bill per link and month by a unique index. */
export async function makeMonthBills(now = new Date()) {
  const {month, from, to} = lastIndiaMonth(now);
  const s = await settings();
  const groups = await Entry.aggregate([
    {$match: {status: 'approved', billId: null, approvedAt: {$gte: from, $lt: to}}},
    {$group: {_id: '$linkId', total: {$sum: '$amount'}}},
  ]);
  let made = 0;
  for (const g of groups) {
    const link = await Link.findById(g._id).lean();
    if (!link) continue;
    let bill = await Bill.findOne({kind: 'shop', linkId: g._id, month});
    if (!bill) {
      bill = await Bill.create({
        no: await nextSeq('capital-bill'),
        kind: 'shop',
        customerId: link.customerId,
        payeeId: link.merchantUserId,
        merchantId: link.merchantId,
        linkId: g._id,
        month,
        total: g.total,
        fee: feeOf(g.total, s),
        dueAt: dueAfter(to, s.graceDays),
      }).catch((err) =>
        err.code === 11000 ? Bill.findOne({kind: 'shop', linkId: g._id, month}) : Promise.reject(err),
      );
      made++;
      billReady(bill);
    }
    await Entry.updateMany(
      {linkId: g._id, status: 'approved', billId: null, approvedAt: {$gte: from, $lt: to}},
      {$set: {billId: String(bill._id)}},
    );
  }
  return made;
}

/** The bill's document: lines for the page and the PDF for Digio. */
export async function documentOf(bill) {
  const payer = await callService(config.identityUrl, '/internal/capital-profile', {userId: bill.customerId});
  const shop = bill.merchantId && (await Merchant.findById(bill.merchantId).lean());
  const lender =
    bill.kind === 'p2p' && (await callService(config.identityUrl, '/internal/capital-profile', {userId: bill.payeeId}));
  const entries =
    bill.kind === 'shop'
      ? await Entry.find({billId: String(bill._id)})
          .sort({approvedAt: 1})
          .lean()
      : [];
  const lines = statementLines({bill, payer, payee: shop ? shop.shopName : lender?.name || 'Lender', entries});
  return {lines, payer};
}

/** Signs with the Bharat ID (PIN and birth date, or Aadhaar OTP above the team's amount), up to the eSign threshold. */
export async function signWithPin(bill, userId, proof) {
  const s = await settings();
  if (bill.total > s.esignAbove) throw new ApiError(400, 'NEEDS_ESIGN', 'Bills this big are signed with Aadhaar eSign');
  const how = await confirm(userId, proof, bill.total, `bill-${bill._id}`);
  const done = await Bill.updateOne(
    {_id: bill._id, customerId: userId, status: 'open'},
    {$set: {status: 'signed', sign: {method: how, at: new Date()}}},
  );
  if (!done.modifiedCount) throw conflict('CHANGED', 'This bill is already signed or settled');
}

/** Starts (or reuses) the Aadhaar eSign on Digio; the browser opens Digio's SDK with the id and token. */
export async function startEsign(bill) {
  if (bill.sign?.docId && bill.sign?.docToken)
    return {id: bill.sign.docId, token: bill.sign.docToken, identifier: bill.sign.identifier};
  const {lines, payer} = await documentOf(bill);
  if (!payer.mobile) throw conflict('NO_MOBILE', 'Your Bharat ID has no mobile number to sign with');
  const identifier = payer.mobile.replace(/^\+91/, '');
  const r = await signRequest({
    fileName: `Pirento-Capital-${bill.kind}-${bill.no}.pdf`,
    pdf: statementPdf(lines),
    signer: identifier,
    name: payer.name,
    reason: `Pirento Capital ${bill.kind === 'p2p' ? 'P2P udhar' : 'bill'} #${bill.no}`,
    callback: `capital-${bill._id}`,
  });
  const sign = {docId: r.id, docToken: r.token, identifier};
  // A P2P loan's draft has no bill yet: the caller keeps `sign` on the loan instead.
  await Bill.updateOne({_id: bill._id}, {$set: {sign: {...sign, method: 'esign'}}});
  return {id: r.id, token: r.token, identifier, sign};
}

/** Asks Digio whether the eSign is done, and marks the bill signed once it is. */
export async function checkEsign(bill) {
  if (!bill.sign?.docId) throw conflict('NOT_STARTED', 'Start the eSign first');
  if ((await documentStatus(bill.sign.docId)) !== 'completed') return false;
  await Bill.updateOne({_id: bill._id, status: 'open'}, {$set: {status: 'signed', 'sign.at': new Date()}});
  return true;
}
