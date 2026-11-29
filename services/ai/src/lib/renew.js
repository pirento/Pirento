// Auto-renewal of AI plans the person switched it on for: within a day of the end, the same plan is bought again
// from the wallet (the purchase ref is per day, so many copies of this job still charge once). A failure (too little
// money, the plan withdrawn) switches it off and tells the person. Plans that will not renew get a warning 3 days out.
import {HOUR, runEvery} from '@pirento/shared/server';
import {Subscription} from '../models/Subscription.js';
import {buyPlan} from './plans.js';
import {planEnding, planNotRenewed, planRenewed} from './notices.js';

const DAY = 86_400_000;

export async function renewDue(now = new Date()) {
  const due = await Subscription.find({autoRenew: true, until: {$gt: now, $lte: new Date(now.getTime() + DAY)}}).limit(
    500,
  );
  for (const sub of due) {
    try {
      const after = await buyPlan(sub.userId, sub.planId, now);
      if (after?.until > sub.until) {
        planRenewed(sub, after.until);
      }
    } catch (err) {
      await Subscription.updateOne({_id: sub._id}, {$set: {autoRenew: false}});
      planNotRenewed(sub, err.message);
    }
  }
}

/** Plans without auto-renew that end within 3 days: the person hears once. */
export async function warnEnding(now = new Date()) {
  const ending = await Subscription.find({
    autoRenew: {$ne: true},
    until: {$gt: now, $lte: new Date(+now + 3 * DAY)},
  }).limit(500);
  for (const sub of ending) planEnding(sub);
  return ending.length;
}

export function startRenewals() {
  runEvery('ai renewals', HOUR, async () => {
    await renewDue();
    await warnEnding();
  });
}
