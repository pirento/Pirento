// The Bharat ID holder's side of business consents: see who asked for what, allow or decline it, revoke it later.
import {Router} from 'express';
import {z} from 'zod';
import {callService, conflict, isId, notFound, requireAuth, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Identity} from '../models/Identity.js';
import {AccessLog} from '../models/AccessLog.js';
import {Consent} from '../models/Consent.js';
import {emit} from '../lib/webhooks.js';

export const consentRoutes = Router();
consentRoutes.use('/consents', requireAuth);

consentRoutes.get('/consents', async (req, res) => {
  res.json({data: await Consent.find({userId: req.user.sub, mode: 'live'}).sort({createdAt: -1}).limit(200)});
});

// Each decision moves from one status only, in one conditional update, so a double click decides once.
const MOVES = {approve: ['pending', 'approved'], decline: ['pending', 'declined'], revoke: ['approved', 'revoked']};

/** How long an allowed sharing lasts, in days; the holder picks one when allowing. */
export const SHARE_DAYS = [30, 90, 365];

consentRoutes.post(
  '/consents/:id',
  validate(
    z.object({
      decision: z.enum(Object.keys(MOVES)),
      days: z
        .number()
        .refine((d) => SHARE_DAYS.includes(d))
        .default(365),
    }),
  ),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('No such request');
    const [from, to] = MOVES[req.body.decision];
    const now = new Date();
    const consent = await Consent.findOneAndUpdate(
      {_id: req.params.id, userId: req.user.sub, status: from},
      {
        $set: {
          status: to,
          decidedAt: now,
          ...(to === 'approved' && {expiresAt: new Date(+now + req.body.days * 86_400_000)}),
        },
      },
      {new: true},
    );
    if (!consent) {
      if (!(await Consent.exists({_id: req.params.id, userId: req.user.sub}))) throw notFound('No such request');
      throw conflict('CHANGED', 'This request was already decided');
    }
    emit(consent.businessId, `consent.${to}`, {id: String(consent._id), reference: consent.reference ?? null});
    res.json({data: consent});
  },
);

/** "This was not me": a check the holder does not recognise opens a support ticket with what is known of it. */
consentRoutes.post('/consents/log/:id/report', async (req, res) => {
  const row = isId(req.params.id) && (await AccessLog.findOne({_id: req.params.id, userId: req.user.sub}).lean());
  if (!row) throw notFound('No such check');
  const doc = await Identity.findOne({userId: req.user.sub}, {email: 1, bharatId: 1}).lean();
  const ticket = await callService(config.supportUrl, '/internal/tickets', {
    userId: req.user.sub,
    email: doc.email,
    subject: `Check I do not recognise: ${row.businessName ?? 'a business'}`.slice(0, 120),
    message: `${row.businessName ?? 'A business'} (${row.businessId}) did "${row.action}" on Bharat ID ending ${doc.bharatId?.slice(-4)} at ${row.createdAt.toISOString()}. I did not ask for this.`,
    product: 'bharat-id',
    via: 'bharat-id',
  });
  res.status(201).json({data: ticket});
});

/** Every live check of your Bharat ID by a business: who, what and when (never the details themselves). */
consentRoutes.get('/consents/log', async (req, res) => {
  res.json({
    data: await AccessLog.find({userId: req.user.sub, mode: 'live'}, {ip: 0, userId: 0})
      .sort({createdAt: -1})
      .limit(200),
  });
});
