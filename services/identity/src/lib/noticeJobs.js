// The identity service's timed notices: allowed sharing ending (7 days before, then ended), and each live business's
// calls of last month, emailed to its owner in the
// first days of the month (India time). Checked every hour by every copy; a `once` key per business and month
// sends it once.
import {HOUR, indiaDay, lastIndiaMonth, runEvery} from '@pirento/shared/server';
import {AccessLog} from '../models/AccessLog.js';
import {Business} from '../models/Business.js';
import {Consent} from '../models/Consent.js';
import {monthlyUsage, sharingEnds} from './notices.js';
import {emit} from './webhooks.js';

export async function sendUsage(now = new Date()) {
  if (Number(indiaDay(now).slice(8)) > 3) return 0; // only on the 1st to the 3rd
  const {month, from, to} = lastIndiaMonth(now);
  const counts = await AccessLog.aggregate([
    {$match: {mode: 'live', createdAt: {$gte: from, $lt: to}}},
    {$group: {_id: '$businessId', calls: {$sum: 1}}},
  ]);
  for (const c of counts) {
    const b = await Business.findById(c._id).lean();
    if (b?.userId) monthlyUsage(b, month, c.calls);
  }
  return counts.length;
}

/** Allowed sharing: a reminder 7 days before it ends, then it ends (each move conditional, each notice once). */
export async function endSharing(now = new Date()) {
  const soon = await Consent.find(
    {status: 'approved', expiresAt: {$gt: now, $lte: new Date(+now + 7 * 86_400_000)}},
    {userId: 1, businessName: 1, expiresAt: 1},
  )
    .limit(1000)
    .lean();
  for (const c of soon) sharingEnds(c, false);
  const ended = await Consent.find({status: 'approved', expiresAt: {$lte: now}}).limit(1000);
  for (const c of ended) {
    const done = await Consent.updateOne({_id: c._id, status: 'approved'}, {$set: {status: 'expired'}});
    if (done.modifiedCount) {
      sharingEnds(c, true);
      emit(c.businessId, 'consent.expired', {id: String(c._id), reference: c.reference ?? null});
    }
  }
  return soon.length + ended.length;
}

export function startNoticeJobs() {
  runEvery('business usage', HOUR, sendUsage);
  runEvery('sharing ends', HOUR, endSharing);
}
