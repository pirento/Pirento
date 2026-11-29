// The identity service's timed notice: each live business's calls of last month, emailed to its owner in the
// first days of the month (India time). Checked every hour by every copy; a `once` key per business and month
// sends it once.
import {HOUR, indiaDay, lastIndiaMonth, runEvery} from '@pirento/shared/server';
import {AccessLog} from '../models/AccessLog.js';
import {Business} from '../models/Business.js';
import {monthlyUsage} from './notices.js';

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

export const startNoticeJobs = () => runEvery('business usage', HOUR, sendUsage);
