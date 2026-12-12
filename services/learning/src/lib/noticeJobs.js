// Pirento Intern's timed notices: a live class about to start (every 5 minutes), practice tasks due within a day
// places ending within a week, and openings that fit a job alert (every hour). Every copy runs them; each notice carries a `once` key, so it goes
// once.
import {HOUR, MINUTE, runEvery} from '@pirento/shared/server';
import {Assignment} from '../models/Assignment.js';
import {Enrolment} from '../models/Enrolment.js';
import {LiveClass} from '../models/LiveClass.js';
import {alertMatches} from '@pirento/shared';
import {JobAlert} from '../models/JobAlert.js';
import {Opening} from '../models/Opening.js';
import {classSoon, jobAlert, programmeEnding, taskDue} from './notices.js';
import {payOwedReferrals} from './program.js';

/** Classes starting in the next 15 minutes: every running intern of that track (or all, for a class for all). */
export async function remindClasses(now = new Date()) {
  const classes = await LiveClass.find({startsAt: {$gt: now, $lte: new Date(+now + 15 * MINUTE)}}).lean();
  for (const c of classes) {
    const filter = {status: 'active', ...(c.track && {'profile.track': c.track})};
    for (const e of await Enrolment.find(filter, {userId: 1}).lean()) classSoon(e.userId, c);
  }
  return classes.length;
}

export async function remindTasks(now = new Date()) {
  const due = await Assignment.find(
    {status: 'open', due: {$gt: now, $lte: new Date(+now + 24 * HOUR)}},
    {userId: 1, title: 1, due: 1},
  )
    .limit(1000)
    .lean();
  for (const a of due) taskDue(a);
  return due.length;
}

export async function remindEnding(now = new Date()) {
  const ending = await Enrolment.find({
    status: 'active',
    endsAt: {$gt: now, $lte: new Date(+now + 7 * 24 * HOUR)},
  }).lean();
  for (const e of ending) programmeEnding(e);
  return ending.length;
}

/** Openings that opened in the last two hours, matched to every job alert (each pair notified once by its key). */
export async function sendJobAlerts(now = new Date()) {
  const fresh = await Opening.find({open: true, updatedAt: {$gte: new Date(+now - 2 * HOUR)}})
    .limit(200)
    .lean();
  if (!fresh.length) return 0;
  let sent = 0;
  for await (const alert of JobAlert.find().lean().cursor()) {
    for (const o of fresh) {
      if (alertMatches(alert, o)) {
        jobAlert(alert, o);
        sent += 1;
      }
    }
  }
  return sent;
}

export function startNoticeJobs() {
  runEvery('class reminders', 5 * MINUTE, remindClasses);
  runEvery('intern reminders', HOUR, async () => {
    await remindTasks();
    await remindEnding();
    await sendJobAlerts();
    await payOwedReferrals();
  });
}
