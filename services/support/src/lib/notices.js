// Every notice the support service sends, worded once: to the customer about their ticket (opened, answered,
// closed, a callback time), and to the support team about new tickets, late ones, WhatsApp hand-overs and
// enquiries. None of these ever fails the caller.
import {getProduct} from '@pirento/shared';
import {callService, clearStaffNotices, notify, notifyStaff} from '@pirento/shared/server';
import {config} from '../config.js';

const label = (t) => `Ticket #${t.ticketNo}`;
const toCustomer = (t, event, big, note) =>
  notify(t.userId, {
    event,
    brand: getProduct(t.product ?? '')?.name ?? 'Pirento',
    label: label(t),
    big,
    note,
    link: `/support/${t._id}`,
  });

// ── The customer ──

export const ticketOpened = (t) =>
  toCustomer(
    t,
    'ticket.opened',
    'We have your request',
    `"${t.subject}". Our team replies here and on your notification channels; keep the ticket number handy.`,
  );

export const ticketAnswered = (t) =>
  toCustomer(
    t,
    'ticket.reply',
    'New reply',
    `The team answered "${t.subject}". Open Support in your dashboard to read it and reply.`,
  );

export const ticketClosed = (t) =>
  toCustomer(t, 'ticket.closed', 'Closed', `"${t.subject}" is closed. Anything left? Write on it and it opens again.`);

const when = (d) =>
  new Date(d).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

export const callbackSet = (t) =>
  toCustomer(
    t,
    'ticket.callback',
    `We call at ${when(t.callbackAt)}`,
    `About "${t.subject}", on the mobile on your account.`,
  );

// ── The support team ──

const teamLink = (t) => `/support/${t._id}`;

/** A new ticket: in the support team's bells until someone takes it; a high-priority one is emailed too. */
export const ticketNew = (t) =>
  notifyStaff('support', {
    event: t.priority === 'high' ? 'staff.ticket-urgent' : 'staff.ticket-new',
    label: label(t),
    big: t.priority === 'high' ? 'High priority' : 'New ticket',
    note: `"${t.subject}"`,
    link: teamLink(t),
    product: t.product,
    key: `ticket-${t._id}`,
  });

export const ticketTaken = (t) => clearStaffNotices(`ticket-${t._id}`);

export const ticketAssigned = (t, assignee, by) =>
  notify(assignee.id, {
    event: 'staff.assigned',
    brand: 'Pirento admin',
    label: label(t),
    big: 'Assigned to you',
    note: `${t.subject ?? 'A support ticket'}, from ${by}.`,
    link: teamLink(t),
  });

/** The customer wrote again: the staffer on it hears; a ticket nobody has taken waits in the queue's bells. */
export function customerWrote(t, body) {
  if (!t.assignee?.id) return;
  notify(t.assignee.id, {
    event: 'staff.reply',
    brand: 'Pirento admin',
    label: label(t),
    big: 'Customer replied',
    note: `"${body.slice(0, 200)}"`,
    link: teamLink(t),
  });
}

/** No answer for 24 hours since the customer last wrote: once per message they are waiting on. */
export const ticketLate = (t) =>
  notifyStaff('support', {
    event: 'staff.ticket-late',
    label: label(t),
    big: 'No answer in 24 hours',
    note: `"${t.subject}"${t.assignee?.email ? `, with ${t.assignee.email}` : ', not taken'}.`,
    link: teamLink(t),
    product: t.product,
    once: `ticket-late-${t._id}-${new Date(t.messages.at(-1).at).getTime()}`,
  });

export const firstReplyLate = (t, hours) =>
  notifyStaff('support', {
    event: 'staff.ticket-first-reply',
    label: label(t),
    big: `No first answer in ${hours} hours`,
    note: `"${t.subject}", ${t.priority} priority${t.assignee?.email ? `, with ${t.assignee.email}` : ', not taken'}.`,
    link: teamLink(t),
    product: t.product,
    once: `ticket-first-${t._id}`,
  });

export const chatHandedOver = (chat, ticketNo) =>
  notifyStaff('whatsapp', {
    event: 'staff.whatsapp',
    label: 'WhatsApp',
    big: 'Wants a person',
    note: `${chat.name || `+${chat.wa.slice(0, 2)} ••••• ${chat.wa.slice(-5)}`}${ticketNo ? `, ticket #${ticketNo}` : ''}.`,
    link: '/admin/notifications?tab=chats',
    key: `wa-${chat._id}`,
  });

export const chatTaken = (chat) => clearStaffNotices(`wa-${chat._id}`);

export const enquiryCame = (e) =>
  notifyStaff('support', {
    event: 'staff.enquiry',
    label: `Enquiry #${e.enquiryNo}`,
    big: e.name,
    note: `"${e.message.slice(0, 200)}"`,
    link: '/admin/enquiries',
    product: e.product,
    key: `enquiry-${e._id}`,
  });

export const enquiryHandled = (e) => clearStaffNotices(`enquiry-${e._id}`);

// ── Grievances: the team hears of a new one and of a missed deadline; the person hears each decision by email
// (they may have no account).
export const grievanceCame = (g) =>
  notifyStaff('support', {
    event: 'staff.grievance',
    label: `Grievance #${g.grievanceNo}`,
    big: g.name,
    note: `"${g.text.slice(0, 200)}" Acknowledge by ${g.ackDueAt.toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}.`,
    link: '/admin/grievances',
    key: `grievance-${g._id}`,
  });

export const grievanceTaken = (g) => clearStaffNotices(`grievance-${g._id}`);

export const grievanceLate = (g, what) =>
  notifyStaff('support', {
    event: 'staff.grievance',
    label: `Grievance #${g.grievanceNo}`,
    big: what === 'ack' ? 'Not acknowledged in time' : 'Not resolved in time',
    note: `${g.name}: "${g.text.slice(0, 160)}"`,
    link: '/admin/grievances',
    once: `grievance-${what}-${g._id}`,
  });

const SAID = {
  acknowledged: 'We have your complaint',
  resolved: 'Resolved',
  rejected: 'Decided',
};
export const grievanceMoved = (g) =>
  callService(config.authUrl, '/internal/notify-email', {
    email: g.email,
    event: 'grievance.update',
    brand: 'Pirento grievance officer',
    label: `Grievance #${g.grievanceNo}`,
    big: SAID[g.status],
    note: (g.status === 'acknowledged'
      ? `The grievance officer is looking into it and will answer by ${g.dueAt.toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata'})}.`
      : g.answer
    ).slice(0, 600),
  }).catch((err) => console.error('grievance email', err.message));
