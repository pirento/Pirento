// Called by the auth service when an account is deleted: remove everything this service keeps about it.
import {Router} from 'express';
import {z} from 'zod';
import {dropFiles, isProduction, requireInternal, validate} from '@pirento/shared/server';
import {runCheckins} from '../lib/checkin.js';
import {applyPlan, planFor} from './account.routes.js';
import {Credential} from '../models/Credential.js';
import {VaultFile} from '../models/VaultFile.js';
import {VaultUsage} from '../models/VaultUsage.js';
import {Record} from '../models/Record.js';
import {Legacy} from '../models/Legacy.js';
import {VaultLog} from '../models/VaultLog.js';
import {Link} from '../models/Link.js';
import {VaultDevice} from '../models/VaultDevice.js';
import {Person} from '../models/Person.js';
import {VaultMessage} from '../models/VaultMessage.js';
import {VaultShare} from '../models/VaultShare.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  const stored = await VaultFile.find({userId, blobKey: {$exists: true}}, {blobKey: 1}).lean();
  await Promise.all([
    Credential.deleteMany({userId}),
    VaultFile.deleteMany({userId}),
    VaultUsage.deleteMany({userId}),
    VaultDevice.deleteMany({userId}),
    Record.deleteMany({userId}),
    Legacy.deleteMany({userId}),
    VaultLog.deleteMany({userId}),
    Link.deleteMany({userId}),
    Person.deleteMany({userId}),
    VaultMessage.deleteMany({userId}),
    // Shares both ways: what they shared, and what was shared with them.
    VaultShare.deleteMany({$or: [{ownerId: userId}, {viewerId: userId}]}),
  ]);
  await dropFiles(stored);
  res.json({data: {forgotten: true}});
});

/** Runs the check-in job now. Off production it may run as at a later time, so tests need not wait months. */
internalRoutes.post('/internal/checkins', validate(z.object({at: z.iso.datetime().optional()})), async (req, res) => {
  await runCheckins(req.body.at && !isProduction() ? new Date(req.body.at) : new Date());
  res.json({data: {ran: true}});
});

/**
 * Pirento AI's look at a person's own vault: how much is kept and the dates coming up, never what is inside (no
 * titles of documents, no fields). Asking about the contents goes through /vault/ask, behind the PIN.
 */
internalRoutes.post(
  '/internal/assistant',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const {userId} = req.body;
    const now = new Date();
    const [records, files, credentials, people, plan, soon] = await Promise.all([
      Record.countDocuments({userId}),
      VaultFile.countDocuments({userId}),
      Credential.countDocuments({userId}),
      Person.countDocuments({userId, role: 'nominee'}),
      Legacy.findOne({userId}, {stage: 1}).lean(),
      Record.countDocuments({userId, 'dates.on': {$gte: now, $lte: new Date(+now + 60 * 86_400_000)}}),
    ]);
    res.json({
      data: {
        records,
        documents: files,
        passwords: credentials,
        extraNominees: people,
        legacyPlan: plan ? plan.stage : 'off',
        datesInNext60Days: soon,
        links: {overview: '/vault/dashboard', calendar: '/vault/dashboard/calendar', legacy: '/vault/dashboard/legacy'},
      },
    });
  },
);

/**
 * A Pirento Pass gives this plan: `dry` only checks it may (on offer, no other plan running); otherwise it is
 * applied once per ref, for the pass's months. The orders service has already taken the money.
 */
internalRoutes.post(
  '/internal/plans/grant',
  validate(
    z.object({
      userId: z.string(),
      planId: z.string(),
      months: z.number().int().min(1).max(24),
      ref: z.string().min(5),
      dry: z.boolean().default(false),
    }),
  ),
  async (req, res) => {
    const {userId, planId, months, ref, dry} = req.body;
    const {plan} = await planFor(userId, planId);
    if (!dry) await applyPlan(userId, plan, ref, months);
    res.json({data: {ok: true, name: plan.name}});
  },
);
