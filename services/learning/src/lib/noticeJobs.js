// Pirento Intern's timed notices: a live class about to start (every 5 minutes), practice tasks due within a day
// and places ending within a week (every hour). Every copy runs them; each notice carries a `once` key, so it goes
// once.
import {HOUR, MINUTE, runEvery} from '@pirento/shared/server';
import {Assignment} from '../models/Assignment.js';
import {Enrolment} from '../models/Enrolment.js';
import {LiveClass} from '../models/LiveClass.js';
import {classSoon, programmeEnding, taskDue} from './notices.js';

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

export function startNoticeJobs() {
  runEvery('class reminders', 5 * MINUTE, remindClasses);
  runEvery('intern reminders', HOUR, async () => {
    await remindTasks();
    await remindEnding();
  });
}
