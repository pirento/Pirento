// Called by Pirento Capital only: an Aadhaar OTP check of a holder for a big approval, and Bharat IDs a Capital
// business starts for its customers at the shop (as staff do in admin → New Bharat ID), after the customer read
// out a code sent to their mobile. The business fills the steps and runs an Aadhaar OTP check with the person
// there; the person signs the declaration and sets the PIN from their own link; our team reviews it and issues a
// Basic Bharat ID. The video KYC is the holder's own, done later on their phone, and makes it Full.
import {Router} from 'express';
import {z} from 'zod';
import {ID_SECTIONS, validateSection} from '@pirento/shared';
import {ApiError, badInput, callService, conflict, notFound, requireInternal, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Identity} from '../models/Identity.js';
import {providerFor, providerNamed} from '../lib/providers.js';
import {nextStep, remindFromNow, sendContinue} from '../lib/reminders.js';
import {UNSIGN} from '../lib/verification.js';
import {mismatchOf, sameMobile} from '../lib/aadhaarFacts.js';

export const capitalRoutes = Router();
capitalRoutes.use('/internal/capital', requireInternal);

const user = z.string().min(1).max(40);

/** Opens an Aadhaar OTP check of the account's own issued Bharat ID; the browser runs it in Digio's SDK. */
capitalRoutes.post(
  '/internal/capital/aadhaar/start',
  validate(z.object({userId: user, ref: z.string().regex(/^[\w-]{4,60}$/)})),
  async (req, res) => {
    const doc = await Identity.findOne({userId: req.body.userId, status: 'approved'}).lean();
    if (!doc) throw conflict('NEEDS_BHARAT_ID', 'No issued Bharat ID for this account');
    const provider = providerFor('aadhaar_otp');
    if (!provider) throw new ApiError(503, 'AADHAAR_OFF', 'Aadhaar OTP checks are not switched on yet');
    const r = await provider.start('aadhaar_otp', doc, {_id: req.body.ref});
    res.json({data: {...r, provider: provider.name}});
  },
);

/** 'passed', 'failed' or 'pending'. */
// Passed only when the Aadhaar is the holder's own and its mobile is the Bharat ID's.
capitalRoutes.post(
  '/internal/capital/aadhaar/outcome',
  validate(z.object({userId: user, provider: z.string().max(20), requestId: z.string().min(1).max(80)})),
  async (req, res) => {
    const p = providerNamed(req.body.provider);
    if (!p?.check) throw badInput('Unknown provider');
    const [{outcome, facts}, doc] = await Promise.all([
      p.check(req.body.requestId),
      Identity.findOne({userId: req.body.userId, status: 'approved'}).lean(),
    ]);
    const mismatch = outcome === 'passed' && (!doc ? 'No issued Bharat ID' : mismatchOf(facts, doc));
    res.json({data: {outcome: mismatch ? 'failed' : outcome, reason: mismatch || ''}});
  },
);

// ── Bharat IDs started by a Capital business ───────────────────────────────
const EDITABLE = {$in: ['draft', 'rejected']};
const by = (merchantId) => `capital:${merchantId}`;
const row = (doc) => ({
  _id: doc._id,
  email: doc.email,
  status: doc.status,
  name: doc.sections?.personal?.fullName ?? '',
  sections: doc.sections,
  aadhaarStatus: doc.aadhaarCheck?.status ?? null,
  aadhaarReason: doc.aadhaarCheck?.reason || undefined,
  level: doc.level,
  bharatId: doc.status === 'approved' ? doc.bharatId : undefined,
  createdAt: doc.createdAt,
  nextStep: nextStep(doc),
});
const merchant = z.object({id: z.string().min(1).max(40), name: z.string().max(120)});
const mine = async (merchantId, id) => {
  const doc = /^[a-f\d]{24}$/i.test(id) && (await Identity.findOne({_id: id, 'enrolledBy.id': by(merchantId)}));
  if (!doc) throw notFound('No application started by your business has this id');
  return doc;
};

capitalRoutes.post('/internal/capital/enrol/list', validate(z.object({merchantId: user})), async (req, res) => {
  const docs = await Identity.find({'enrolledBy.id': by(req.body.merchantId)})
    .sort({createdAt: -1})
    .limit(200);
  res.json({data: docs.map(row)});
});

/** Starts an application for a customer at the shop: their account (found or made) and their mobile. */
capitalRoutes.post(
  '/internal/capital/enrol/start',
  validate(
    z.object({
      merchant,
      email: z.email().trim().toLowerCase(),
      name: z.string().trim().max(80).default(''),
      mobile: z.string().trim(),
      agreed: z.literal(true, {message: 'Confirm the person has read and accepted the terms'}),
    }),
  ),
  async (req, res) => {
    const contact = validateSection('contact', {mobile: req.body.mobile});
    if (contact.error) throw badInput(contact.error);
    const {userId} = await callService(config.authUrl, '/internal/account-for', {
      email: req.body.email,
      name: req.body.name,
    });
    const existing = await Identity.findOne({userId});
    if (existing && !['draft', 'rejected'].includes(existing.status))
      throw conflict('ALREADY_APPLIED', `This person's Bharat ID is already ${existing.status}`);
    if (existing?.enrolledBy?.id && existing.enrolledBy.id !== by(req.body.merchant.id))
      throw conflict('STARTED_ELSEWHERE', 'Someone else has already started this person’s Bharat ID');
    const doc = await Identity.findOneAndUpdate(
      {userId},
      {
        // Always set (not only on insert): a model default would otherwise win on a new document.
        $set: {'sections.contact': contact.data, assisted: true, ...remindFromNow()},
        $setOnInsert: {
          userId,
          email: req.body.email,
          enrolledBy: {id: by(req.body.merchant.id), email: req.body.merchant.name},
        },
      },
      {new: true, upsert: true},
    );
    const sent = await sendContinue(
      doc,
      `Your Bharat ID application was started for you at ${req.body.merchant.name}.`,
    );
    res.status(201).json({data: {...row(doc), sent}});
  },
);

const one = z.object({merchantId: user, id: z.string().max(40)});

capitalRoutes.post(
  '/internal/capital/enrol/draft',
  validate(one.extend({section: z.string().max(20), values: z.record(z.string(), z.unknown())})),
  async (req, res) => {
    if (!ID_SECTIONS.some((s) => s.id === req.body.section)) throw notFound('No such step');
    const {data, error} = validateSection(req.body.section, req.body.values);
    if (error) throw badInput(error);
    const doc = await mine(req.body.merchantId, req.body.id);
    const saved = await Identity.findOneAndUpdate(
      {_id: doc._id, status: EDITABLE},
      // A changed step voids the signature and the Aadhaar check, both made on the old details.
      {$set: {[`sections.${req.body.section}`]: data, ...remindFromNow()}, $unset: UNSIGN},
      {new: true},
    );
    if (!saved) throw conflict('LOCKED', 'This application was just submitted');
    res.json({data: row(saved)});
  },
);

/** The Aadhaar OTP check with the person at the shop (a code to their Aadhaar mobile), after every step is filled. */
capitalRoutes.post('/internal/capital/enrol/aadhaar', validate(one), async (req, res) => {
  const doc = await mine(req.body.merchantId, req.body.id);
  if (!['draft', 'rejected'].includes(doc.status)) throw conflict('LOCKED', 'This application was already submitted');
  const missing = ID_SECTIONS.find((s) => !doc.sections?.[s.id]);
  if (missing) throw new ApiError(400, 'INCOMPLETE', `Finish the "${missing.title}" step first`);
  if (doc.aadhaarCheck?.status === 'passed') throw conflict('AADHAAR_DONE', 'The Aadhaar check is already done');
  // A failed or unfinished check may be run again.
  const provider = providerFor('aadhaar_otp');
  if (!provider) throw new ApiError(503, 'AADHAAR_OFF', 'Aadhaar OTP checks are not switched on yet');
  const r = await provider.start(
    'aadhaar_otp',
    {...doc.toObject(), fullName: doc.sections.personal.fullName},
    {
      _id: `E${doc._id}${Date.now().toString(36)}`,
    },
  );
  await Identity.updateOne(
    {_id: doc._id, status: EDITABLE},
    {$set: {aadhaarCheck: {provider: provider.name, requestId: r.requestId, status: 'pending', at: new Date()}}},
  );
  res.json({data: {id: r.requestId, token: r.token, identifier: r.identifier, environment: r.environment, sdk: r.sdk}});
});

/** Asks how the Aadhaar check went and records it. */
capitalRoutes.post('/internal/capital/enrol/aadhaar/check', validate(one), async (req, res) => {
  const doc = await mine(req.body.merchantId, req.body.id);
  const c = doc.aadhaarCheck;
  if (!c?.requestId) throw conflict('NOT_STARTED', 'Start the Aadhaar check first');
  if (c.status === 'pending') {
    const {outcome, facts} = await providerNamed(c.provider).check(c.requestId);
    // The Aadhaar must be the one on the application, and its mobile the application's mobile.
    const mismatch = outcome === 'passed' ? mismatchOf(facts, doc) : '';
    if (outcome !== 'pending')
      await Identity.updateOne(
        {_id: doc._id, 'aadhaarCheck.requestId': c.requestId},
        {
          $set: {
            'aadhaarCheck.status': mismatch ? 'failed' : outcome,
            'aadhaarCheck.reason': mismatch,
            'aadhaarCheck.mobileMatch': sameMobile(facts.mobile, doc.sections?.contact?.mobile),
            'aadhaarCheck.at': new Date(),
          },
        },
      );
  }
  res.json({data: row(await Identity.findById(doc._id))});
});

/** Sends the person their link again: they sign the declaration and set their PIN themselves, then submit. */
capitalRoutes.post('/internal/capital/enrol/remind', validate(one), async (req, res) => {
  const doc = await mine(req.body.merchantId, req.body.id);
  if (!['draft', 'rejected'].includes(doc.status)) throw conflict('LOCKED', 'This application was already submitted');
  res.json({data: await sendContinue(doc, 'A reminder: your Bharat ID application is waiting for you.')});
});
