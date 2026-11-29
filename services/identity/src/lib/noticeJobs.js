// The identity service's timed notice: each live business's calls of last month, emailed to its owner in the
// first days of the month (India time). Checked every hour by every copy; a `once` key per business and month
// sends it once.
import {HOUR, indiaDay, runEvery} from '@pirento/shared/server';
import {AccessLog} from '../models/AccessLog.js';
import {Business} from '../models/Business.js';
import {monthlyUsage} from './notices.js';

/** Last month as YYYY-MM and its bounds, India time. */
export function lastMonth(now = new Date()) {
  const [y, m] = indiaDay(now).split('-').map(Number);
  const from = new Date(`${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}-01T00:00:00+05:30`);
  const to = new Date(`${y}-${String(m).padStart(2, '0')}-01T00:00:00+05:30`);
  return {month: indiaDay(from).slice(0, 7), from, to};
}

export async function sendUsage(now = new Date()) {
  if (Number(indiaDay(now).slice(8)) > 3) return 0; // only on the 1st to the 3rd
  const {month, from, to} = lastMonth(now);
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
