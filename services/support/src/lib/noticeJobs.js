// The support service's timed notice: tickets the customer has waited on for 24 hours, told to the support team
// once per message they are waiting on (a `once` key), and tickets past their first-answer target (once each),
// checked every hour (the late tickets) and every 15 minutes (first answers) by every copy.
import {FIRST_REPLY_HOURS} from '@pirento/shared';
import {HOUR, MINUTE, runEvery} from '@pirento/shared/server';
import {Ticket} from '../models/Ticket.js';
import {Grievance} from '../models/Grievance.js';
import {firstReplyLate, grievanceLate, ticketLate} from './notices.js';

export async function flagLateTickets(now = new Date()) {
  const due = new Date(now - 24 * HOUR);
  const tickets = await Ticket.find(
    {status: 'open', updatedAt: {$lte: due, $gte: new Date(now - 14 * 24 * HOUR)}},
    {ticketNo: 1, subject: 1, product: 1, assignee: 1, messages: {$slice: -1}},
  )
    .limit(300)
    .lean();
  const late = tickets.filter((t) => t.messages.at(-1)?.from === 'customer' && t.messages.at(-1).at <= due);
  for (const t of late) ticketLate(t);
  return late.length;
}

export async function flagFirstReplies(now = new Date()) {
  let n = 0;
  for (const [priority, hours] of Object.entries(FIRST_REPLY_HOURS)) {
    const tickets = await Ticket.find(
      {
        status: 'open',
        priority,
        firstReplyAt: null,
        createdAt: {$lte: new Date(now - hours * HOUR), $gte: new Date(now - 3 * 24 * HOUR)},
      },
      {ticketNo: 1, subject: 1, product: 1, priority: 1, assignee: 1},
    )
      .limit(300)
      .lean();
    for (const t of tickets) firstReplyLate(t, hours);
    n += tickets.length;
  }
  return n;
}

/** Grievances past the time to acknowledge or to resolve: the team is told once for each. */
export async function flagGrievances(now = new Date()) {
  const [ack, resolve] = await Promise.all([
    Grievance.find({status: 'received', ackDueAt: {$lt: now}})
      .limit(300)
      .lean(),
    Grievance.find({status: {$in: ['received', 'acknowledged']}, dueAt: {$lt: now}})
      .limit(300)
      .lean(),
  ]);
  for (const g of ack) grievanceLate(g, 'ack');
  for (const g of resolve) grievanceLate(g, 'resolve');
  return ack.length + resolve.length;
}

export const startNoticeJobs = () => {
  runEvery('grievances', HOUR, flagGrievances);
  runEvery('late tickets', HOUR, flagLateTickets);
  runEvery('first answers', 15 * MINUTE, flagFirstReplies);
};
