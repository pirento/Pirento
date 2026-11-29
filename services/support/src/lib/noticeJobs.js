// The support service's timed notice: tickets the customer has waited on for 24 hours, told to the support team
// once per message they are waiting on (a `once` key), checked every hour by every copy.
import {HOUR, runEvery} from '@pirento/shared/server';
import {Ticket} from '../models/Ticket.js';
import {ticketLate} from './notices.js';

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

export const startNoticeJobs = () => runEvery('late tickets', HOUR, flagLateTickets);
