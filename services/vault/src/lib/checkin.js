// The check-in that starts a release. Any use of the vault counts as a sign of life (markSeen). Once an hour the job
// looks for quiet plans: after three quiet months a reminder goes in the 4th, 5th and 6th month (email, SMS and the
// dashboard's bell, each with an "I am here" link); after that the case waits for the team to call the nominee.
// Each step is claimed by one conditional update, so with many copies of the service it still happens once.
import crypto from 'node:crypto';
import {LEGACY, quietStage} from '@pirento/shared';
import {Legacy} from '../models/Legacy.js';
import {logAction} from './log.js';
import {caseNeedsCall, checkinReminder, vouchText} from './notices.js';
import {config} from '../config.js';
import {Person} from '../models/Person.js';
import {contactsOf, mobileOf} from './contacts.js';

const MONTH = 30 * 86_400_000;
const HOUR = 3_600_000;
const LIVE = ['active', 'reminding', 'call-nominee', 'nominee-reached']; // before a certificate is verified

/** A sign of life: back to active, reminders cleared. Written at most once an hour per person. */
export async function markSeen(userId, now = new Date()) {
  const done = await Legacy.updateOne(
    {userId, stage: {$in: LIVE}, lastSeenAt: {$lt: new Date(now - HOUR)}},
    {$set: {lastSeenAt: now, stage: 'active', reminders: 0}, $unset: {aliveHash: 1, remindedAt: 1}},
  );
  if (done.modifiedCount) await logAction(userId, 'seen', {by: 'system'});
}

export const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

export async function runCheckins(now = new Date()) {
  const quietSince = new Date(now - LEGACY.quietMonths * MONTH);
  const due = await Legacy.find({stage: {$in: ['active', 'reminding']}, lastSeenAt: {$lte: quietSince}}).limit(500);
  for (const plan of due) {
    const months = Math.floor((now - plan.lastSeenAt) / MONTH);
    const {stage, reminder} = quietStage(months);
    if (stage === plan.stage && reminder <= plan.reminders) continue;
    const token = crypto.randomBytes(24).toString('base64url');
    const claimed = await Legacy.updateOne(
      {_id: plan._id, stage: plan.stage, reminders: plan.reminders},
      {$set: {stage, reminders: reminder, remindedAt: now, aliveHash: hashToken(token)}},
    );
    if (!claimed.modifiedCount) continue;
    if (stage === 'call-nominee') {
      await logAction(plan.userId, 'case.call-nominee', {by: 'system'});
      caseNeedsCall(plan);
      continue; // the team's queue shows it; nothing more goes to the owner
    }
    await logAction(plan.userId, 'reminder', {target: `${reminder} of ${LEGACY.reminderMonths.length}`, by: 'system'});
    checkinReminder(plan, reminder, months, token);
    await askTrusted(plan).catch((err) => console.error('vault vouch', err.message));
  }
}

/** With a reminder, each trusted contact gets a link to say the owner is well (a fresh link each time). */
async function askTrusted(plan) {
  const people = await Person.find({userId: plan.userId, role: 'trusted'});
  if (!people.length) return;
  const {name} = await contactsOf(plan.userId);
  for (const p of people) {
    const token = crypto.randomBytes(24).toString('base64url');
    await Person.updateOne({_id: p._id}, {$set: {vouchHash: hashToken(token)}});
    await vouchText(mobileOf(p), name || 'Someone', `${config.siteUrl}/vault/vouch?t=${token}`);
    await logAction(plan.userId, 'trusted.asked', {target: p.name, by: 'system'});
  }
}

export function startCheckins() {
  const run = () => runCheckins().catch((err) => console.error('vault check-ins', err.message));
  setTimeout(run, 45_000).unref();
  setInterval(run, HOUR).unref();
}
