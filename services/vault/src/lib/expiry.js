// Expiry and date reminders: once an hour, records with a date within 30 days get a reminder at 30 and 7 days
// (one key each), and files whose document expires within 30 days get one email to their owner. Each
// reminder is claimed by one conditional update, so with many copies of the service it still goes once.
import {DATE_REMIND_DAYS, reminderDue} from '@pirento/shared';
import {Record} from '../models/Record.js';
import {VaultFile} from '../models/VaultFile.js';
import {dateSoon, documentExpiring} from './notices.js';

const DAY = 86_400_000;

export async function sendExpiryReminders(now = new Date()) {
  const soon = new Date(now.getTime() + 30 * DAY);
  const due = await VaultFile.find(
    {expiresOn: {$gte: now, $lte: soon}, expiryReminded: {$exists: false}},
    {userId: 1, name: 1, label: 1, expiresOn: 1},
  ).limit(500);
  for (const f of due) {
    const claimed = await VaultFile.updateOne(
      {_id: f._id, expiryReminded: {$exists: false}},
      {$set: {expiryReminded: now}},
    );
    if (!claimed.modifiedCount) continue;
    const days = Math.max(0, Math.ceil((f.expiresOn - now) / DAY));
    documentExpiring(f, days);
  }
}

/** Dates in records (renewals, dues): a reminder 30 and 7 days before, each sent once by its key. */
export async function sendDateReminders(now = new Date()) {
  const records = await Record.find(
    {'dates.on': {$gt: now, $lte: new Date(now.getTime() + 30 * DAY)}},
    {userId: 1, title: 1, dates: 1},
  )
    .limit(2000)
    .lean();
  for (const r of records) {
    for (const d of r.dates) {
      const days = reminderDue(d.on, DATE_REMIND_DAYS, now);
      if (days) dateSoon(r, d, days);
    }
  }
  return records.length;
}

export function startExpiryReminders() {
  const run = () =>
    Promise.all([sendExpiryReminders(), sendDateReminders()]).catch((err) =>
      console.error('expiry reminders', err.message),
    );
  setTimeout(run, 30_000).unref();
  setInterval(run, 60 * 60_000).unref();
}
