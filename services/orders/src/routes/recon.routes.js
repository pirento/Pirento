// Admin → Reconcile (finance, ACCESS.payments): each India day's run of lib/recon.js, the payments that did not
// match, run a day again, and resolve an item with a note. Every change is audited.
import {Router} from 'express';
import {z} from 'zod';
import {
  ACCESS,
  audit,
  conflict,
  indiaDay,
  isId,
  notFound,
  razorpayConfig,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {reconcileDay} from '../lib/recon.js';
import {ReconItem, ReconRun} from '../models/Recon.js';

export const reconRoutes = Router();
reconRoutes.use('/staff/recon', requireAuth, requireRole(...ACCESS.payments));

reconRoutes.get('/staff/recon', async (_req, res) => {
  const [runs, open] = await Promise.all([
    ReconRun.find().sort({_id: -1}).limit(30).lean(),
    ReconItem.find({resolved: null}).sort({day: -1}).limit(300).lean(),
  ]);
  res.json({data: {on: Boolean(razorpayConfig()), runs, open}});
});

reconRoutes.get('/staff/recon/:day', async (req, res) => {
  const day = String(req.params.day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw notFound('No such day');
  res.json({data: await ReconItem.find({day}).sort({kind: 1}).lean()});
});

reconRoutes.post('/staff/recon/run', validate(z.object({day: z.iso.date()})), async (req, res) => {
  if (!razorpayConfig()) throw conflict('RAZORPAY_OFF', 'Card and UPI payments are not switched on');
  if (req.body.day >= indiaDay()) throw conflict('NOT_OVER', 'Only a day that is over can be reconciled');
  const result = await reconcileDay(req.body.day, req.user.email).catch((err) => {
    throw conflict('RECON_FAILED', `Could not reconcile: ${err.message}`);
  });
  if (!result) throw conflict('RUNNING', 'This day is being reconciled already');
  audit(req, 'recon.run', req.body.day, `${result.problems.length} not matched`);
  res.json({data: {problems: result.problems.length, matched: result.matched, razorpay: result.razorpay}});
});

reconRoutes.post(
  '/staff/recon/items/:id/resolve',
  validate(z.object({note: z.string().trim().min(3).max(500)})),
  async (req, res) => {
    const item =
      isId(req.params.id) &&
      (await ReconItem.findOneAndUpdate(
        {_id: req.params.id, resolved: null},
        {$set: {resolved: {by: req.user.email, at: new Date(), note: req.body.note}}},
        {new: true},
      ).lean());
    if (!item) throw notFound('Not found, or resolved already');
    audit(req, 'recon.resolve', item.paymentId, req.body.note);
    res.json({data: item});
  },
);
