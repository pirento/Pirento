// The team's saved replies: listed for anyone answering tickets or WhatsApp, saved and removed by them, audited.
import {Router} from 'express';
import {z} from 'zod';
import {ACCESS, audit, isId, notFound, requireRole, validate} from '@pirento/shared/server';
import {ReplyTemplate} from '../models/ReplyTemplate.js';

export const templateRoutes = Router();
// Ticket and WhatsApp answerers both use them.
const team = [...new Set([...ACCESS.support, ...ACCESS.whatsapp])];
templateRoutes.use('/staff/templates', requireRole(...team));

templateRoutes.get('/staff/templates', async (_req, res) =>
  res.json({data: await ReplyTemplate.find().sort({title: 1}).limit(200)}),
);

const body = z.object({title: z.string().trim().min(2).max(60), body: z.string().trim().min(2).max(1500)});

templateRoutes.post('/staff/templates', validate(body), async (req, res) => {
  const t = await ReplyTemplate.create({...req.body, by: req.user.email});
  audit(req, 'template.save', t.title);
  res.status(201).json({data: t});
});

templateRoutes.delete('/staff/templates/:id', async (req, res) => {
  const t = isId(req.params.id) && (await ReplyTemplate.findByIdAndDelete(req.params.id));
  if (!t) throw notFound('No saved reply with that id');
  audit(req, 'template.delete', t.title);
  res.json({data: {ok: true}});
});
