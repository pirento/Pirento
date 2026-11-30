// Sorting a new ticket with Pirento AI, after it is saved: never slows or fails opening it. The AI can raise the
// priority (the queue lists high first) and fill in the product when the customer did not say; then the ticket goes
// to the support staffer with the least open work.
import {PRODUCTS} from '@pirento/shared';
import {callService} from '@pirento/shared/server';
import {config} from '../config.js';
import {Ticket} from '../models/Ticket.js';
import {ticketAssigned} from './notices.js';

const RANK = {low: 0, medium: 1, high: 2};

/** The higher of the customer's and the AI's priority. */
export const higher = (a, b) => (RANK[b] > RANK[a] ? b : a);

export async function triage(ticket) {
  try {
    const t = await callService(
      config.aiUrl,
      '/internal/jobs/triage',
      {
        input: {
          subject: ticket.subject,
          message: ticket.messages[0]?.body?.slice(0, 2000),
          products: PRODUCTS.map((p) => p.slug),
        },
      },
      {timeoutMs: 60_000},
    );
    const product = PRODUCTS.some((p) => p.slug === t.product) ? t.product : undefined;
    await Ticket.updateOne(
      {_id: ticket._id},
      {
        $set: {
          triage: {priority: t.priority, product: product ?? '', category: String(t.category).slice(0, 40)},
          priority: higher(ticket.priority, t.priority),
          ...(!ticket.product && product && {product}),
        },
      },
    );
  } catch (err) {
    if (err.status !== 503) console.error('triage', err.message); // 503: the AI is off, nothing to do
  }
  await route(ticket).catch((err) => console.error('ticket routing', err.message));
}

/** The support staffer with the fewest open tickets; ties go to the first listed. */
export function leastBusy(staff, openCounts) {
  let best = null;
  for (const s of staff) {
    const n = openCounts.get(s.id) ?? 0;
    if (!best || n < best.n) best = {...s, n};
  }
  return best;
}

/**
 * Hands a new ticket to the support staffer with the least open work, unless someone took it meanwhile (one
 * conditional update). Only the support role: finance and superadmins pick up what they choose.
 */
export async function route(ticket) {
  const staff = await callService(config.authUrl, '/internal/staff-of', {roles: ['support']});
  if (!staff.length) return null;
  const open = await Ticket.aggregate([
    {$match: {status: {$ne: 'closed'}, 'assignee.id': {$in: staff.map((s) => s.id)}}},
    {$group: {_id: '$assignee.id', n: {$sum: 1}}},
  ]);
  const pick = leastBusy(staff, new Map(open.map((r) => [r._id, r.n])));
  const done = await Ticket.findOneAndUpdate(
    {_id: ticket._id, 'assignee.id': {$exists: false}},
    {$set: {assignee: {id: pick.id, email: pick.email}}},
    {new: true},
  );
  // The team's queue notice stays until someone answers: an automatic hand-over is not a person taking it.
  if (done) ticketAssigned(done, {id: pick.id, email: pick.email}, 'Pirento AI');
  return done;
}
