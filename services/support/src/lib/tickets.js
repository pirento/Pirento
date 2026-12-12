// Opening a ticket, the one way every door does it (the support desk, Pirento AI, WhatsApp): numbered, sorted in the
// background, and confirmed to the customer with its number on their notification channels.
import {nextSeq} from '@pirento/shared/server';
import {Ticket} from '../models/Ticket.js';
import {triage} from './triage.js';
import {ticketNew, ticketOpened} from './notices.js';

export async function openTicket({userId, email, subject, message, product, orderNo, priority, via}) {
  const ticket = await Ticket.create({
    ticketNo: (await nextSeq('ticket')) + 10_000_000,
    userId,
    email,
    subject,
    orderNo,
    product,
    ...(priority && {priority}),
    ...(via && {via}),
    messages: [{from: 'customer', body: message}],
  });
  triage(ticket); // in the background
  ticketOpened(ticket);
  // A WhatsApp hand-over tells the team as a chat (lib/whatsapp.js), not twice.
  if (via !== 'whatsapp') ticketNew(ticket);
  return ticket;
}

/** The team's first answer on a ticket, kept once (a conditional update), for the first-answer target. */
export const firstReply = (id) => Ticket.updateOne({_id: id, firstReplyAt: null}, {$set: {firstReplyAt: new Date()}});
