// Daily limits per customer, so one ID cannot be run up across many shops in a day: at most `maxEntriesPerDay`
// entries and `maxShopsPerDay` different shops (India day). Taken in one conditional update; a refusal also tells
// the team once a day.
import {ApiError, indiaDay} from '@pirento/shared/server';
import {DayCount} from '../models/DayCount.js';
import {toTeam} from './notices.js';

const DAY = 86_400_000;

/** The filter that only matches while one more entry from this shop stays within both limits. */
export const roomFor = (merchantId, {maxEntriesPerDay, maxShopsPerDay}) => ({
  entries: {$lt: maxEntriesPerDay},
  $or: [{shops: merchantId}, {[`shops.${maxShopsPerDay - 1}`]: {$exists: false}}],
});

export async function takeDaySlot(customerId, merchantId, s, now = new Date()) {
  const _id = `${customerId}-${indiaDay(now)}`;
  try {
    await DayCount.findOneAndUpdate(
      {_id, ...roomFor(merchantId, s)},
      {
        $inc: {entries: 1},
        $addToSet: {shops: merchantId},
        $setOnInsert: {expiresAt: new Date(now.getTime() + 2 * DAY)},
      },
      {upsert: true},
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
    // The row exists but the filter did not match: a limit is reached.
    toTeam(
      'Daily limit reached',
      `A customer hit the daily udhar limit (${indiaDay(now)}).`,
      `capital-velocity-${_id}`,
    );
    throw new ApiError(
      429,
      'DAILY_LIMIT',
      'This customer has reached today’s udhar limit across shops. Try again tomorrow.',
    );
  }
}
