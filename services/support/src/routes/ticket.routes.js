// Opening a ticket, reading it, replying and closing.
import {Router} from 'express';
import {z} from 'zod';
import {ApiError, HANDS_OUT_WORK, audit, canUse, isId, notFound, validate} from '@pirento/shared/server';
import {PRODUCTS} from '@pirento/shared';
import {PRIORITIES, Ticket} from '../models/Ticket.js';
import {firstReply, openTicket} from '../lib/tickets.js';
import {callbackSet, customerWrote, ticketAnswered, ticketAssigned, ticketClosed, ticketTaken} from '../lib/notices.js';

export const ticketRoutes = Router();

const messageBody = z.string().trim().min(2, 'Write a message').max(4000);

/** The team opens tickets that are theirs or nobody's yet; a superadmin or team lead opens any. */
const teamCanOpen = (req, ticket) =>
  canUse(req, 'support') &&
  (HANDS_OUT_WORK.includes(req.user.role) || !ticket.assignee?.id || ticket.assignee.id === req.user.sub);

/** The ticket in the URL, if it is the caller's or the caller's team may open it. */
async function findTicket(req) {
  const ticket = isId(req.params.id) && (await Ticket.findById(req.params.id));
  if (!ticket || (ticket.userId !== req.user.sub && !teamCanOpen(req, ticket))) throw notFound('Ticket not found');
  return ticket;
}

ticketRoutes.post(
  '/',
  validate(
    z.object({
      subject: z.string().trim().min(3, 'Add a short subject').max(120),
      message: messageBody,
      orderNo: z.number().int().positive().optional(),
      product: z.enum(PRODUCTS.map((p) => p.slug)).optional(),
      priority: z.enum(PRIORITIES).default('medium'),
    }),
  ),
  async (req, res) => {
    const ticket = await openTicket({
      userId: req.user.sub,
      email: req.user.email,
      subject: req.body.subject,
      message: req.body.message,
      orderNo: req.body.orderNo,
      product: req.body.product,
      priority: req.body.priority,
    });
    res.status(201).json({data: ticket});
  },
);

ticketRoutes.get('/', async (req, res) => {
  res.json({data: await Ticket.find({userId: req.user.sub}, {messages: 0, notes: 0}).sort({updatedAt: -1}).limit(100)});
});

/** Staff see team notes on other people's tickets; customers never do. */
const forCaller = (req, ticket) => {
  const t = ticket.toObject();
  if (t.userId === req.user.sub || !canUse(req, 'support')) delete t.notes;
  return t;
};

ticketRoutes.get('/:id', async (req, res) => res.json({data: forCaller(req, await findTicket(req))}));

ticketRoutes.post('/:id/messages', validate(z.object({body: messageBody})), async (req, res) => {
  const ticket = await findTicket(req);
  // A staff member replying to someone else's ticket speaks for Pirento; on their own ticket they are a customer.
  const from = canUse(req, 'support') && ticket.userId !== req.user.sub ? 'staff' : 'customer';
  const updated = await Ticket.findByIdAndUpdate(
    ticket._id,
    {$push: {messages: {from, body: req.body.body}}, $set: {status: from === 'staff' ? 'answered' : 'open'}},
    {new: true},
  );
  if (from === 'staff') {
    await firstReply(ticket._id);
    audit(req, 'ticket.reply', `#${ticket.ticketNo ?? ticket._id}`);
    ticketTaken(ticket);
    ticketAnswered(ticket);
  } else customerWrote(ticket, req.body.body);
  res.json({data: forCaller(req, updated)});
});

ticketRoutes.post('/:id/close', async (req, res) => {
  const ticket = await findTicket(req);
  const closed = await Ticket.findOneAndUpdate(
    {_id: ticket._id, status: {$ne: 'closed'}},
    {status: 'closed'},
    {new: true},
  );
  if (closed) {
    ticketTaken(ticket);
    if (ticket.userId !== req.user.sub) ticketClosed(ticket); // the team closed it: the customer hears
  }
  res.json({data: forCaller(req, closed ?? ticket)});
});

/** The customer rates their closed ticket, once: 1–5 stars and an optional line for the team. */
ticketRoutes.post(
  '/:id/rating',
  validate(z.object({stars: z.number().int().min(1).max(5), comment: z.string().trim().max(500).optional()})),
  async (req, res) => {
    const rated = isId(req.params.id)
      ? await Ticket.findOneAndUpdate(
          {_id: req.params.id, userId: req.user.sub, status: 'closed', rating: {$exists: false}},
          {$set: {rating: {stars: req.body.stars, comment: req.body.comment || undefined, at: new Date()}}},
          {new: true},
        )
      : null;
    if (!rated) throw new ApiError(409, 'NOT_RATEABLE', 'Only your own closed ticket can be rated, once');
    res.json({data: forCaller(req, rated)});
  },
);

/** Staff only, on someone else's ticket. */
async function staffTicket(req) {
  const ticket = await findTicket(req);
  if (!canUse(req, 'support') || ticket.userId === req.user.sub) throw notFound('Ticket not found');
  return ticket;
}

ticketRoutes.post('/:id/notes', validate(z.object({body: z.string().trim().min(2).max(2000)})), async (req, res) => {
  const ticket = await staffTicket(req);
  const updated = await Ticket.findByIdAndUpdate(
    ticket._id,
    {$push: {notes: {by: req.user.email, body: req.body.body}}},
    {new: true},
  );
  audit(req, 'ticket.note', `#${ticket.ticketNo}`);
  res.json({data: forCaller(req, updated)});
});

ticketRoutes.patch(
  '/:id/assign',
  validate(z.object({assignee: z.object({id: z.string().min(1).max(40), email: z.email()}).nullable()})),
  async (req, res) => {
    const ticket = await staffTicket(req);
    const {assignee} = req.body;
    if (assignee && assignee.id !== req.user.sub && !HANDS_OUT_WORK.includes(req.user.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'Only a superadmin or team lead can assign a ticket to someone else');
    }
    const updated = await Ticket.findByIdAndUpdate(
      ticket._id,
      assignee ? {$set: {assignee}} : {$unset: {assignee: 1}},
      {new: true},
    );
    audit(req, 'ticket.assign', `#${ticket.ticketNo}`, assignee?.email ?? 'unassigned');
    if (assignee) ticketTaken(ticket);
    if (assignee && assignee.id !== req.user.sub) ticketAssigned(ticket, assignee, req.user.email);
    res.json({data: forCaller(req, updated)});
  },
);

/** The team sets (or moves) the time they will call the customer back; the customer is told. */
ticketRoutes.patch(
  '/:id/callback',
  validate(z.object({at: z.coerce.date().refine((d) => d > new Date(), 'Pick a time from now on')})),
  async (req, res) => {
    const ticket = await staffTicket(req);
    const updated = await Ticket.findByIdAndUpdate(ticket._id, {$set: {callbackAt: req.body.at}}, {new: true});
    audit(req, 'ticket.callback', `#${ticket.ticketNo}`, req.body.at.toISOString());
    ticketTaken(ticket);
    callbackSet(updated);
    res.json({data: forCaller(req, updated)});
  },
);
