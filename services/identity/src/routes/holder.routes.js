// The holder's own safety controls: a new PIN when the old one is forgotten, freezing the ID at once (a lost phone)
// and opening it again, changing the mobile to the one now linked to their Aadhaar, and a copy of everything we keep
// about them. Each sensitive step is proven with an Aadhaar OTP on Digio (HolderCheck), used once.
import {Router} from 'express';
import {z} from 'zod';
import {pinProblem} from '@pirento/shared';
import {ApiError, badInput, conflict, isId, notFound, requireAuth, validate} from '@pirento/shared/server';
import {AccessLog} from '../models/AccessLog.js';
import {ChangeRequest} from '../models/ChangeRequest.js';
import {Consent} from '../models/Consent.js';
import {HOLDER_CHECKS, HolderCheck} from '../models/HolderCheck.js';
import {Identity} from '../models/Identity.js';
import {mismatchOf, sameMobile} from '../lib/aadhaarFacts.js';
import {hashPin} from '../lib/pin.js';
import {providerFor, providerNamed} from '../lib/providers.js';
import {holderSafety} from '../lib/notices.js';
import {publicName} from '../lib/publicName.js';
import {qrToken} from '../lib/qr.js';

export const holderRoutes = Router();
holderRoutes.use(
  ['/aadhaar-checks', '/pin/reset', '/freeze', '/unfreeze', '/mobile', '/me/export', '/me/qr'],
  requireAuth,
);

const CHECK_MS = 30 * 60_000;
// Which status an ID must be in for each purpose.
const NEEDS = {pin: 'approved', unfreeze: 'frozen', mobile: 'approved'};
const withMobile = (doc, mobile) => ({
  ...doc,
  sections: {...doc.sections, contact: {...doc.sections?.contact, mobile}},
});

/** Opens an Aadhaar OTP on Digio for one purpose; the browser runs it in Digio's SDK. */
holderRoutes.post(
  '/aadhaar-checks',
  validate(
    z.object({
      purpose: z.enum(HOLDER_CHECKS),
      mobile: z
        .string()
        .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile')
        .optional(),
    }),
  ),
  async (req, res) => {
    const {purpose, mobile} = req.body;
    const doc = await Identity.findOne({userId: req.user.sub, status: NEEDS[purpose]}).lean();
    if (!doc) throw conflict('WRONG_STATUS', 'This is not open for your Bharat ID right now');
    if (purpose === 'mobile' && (!mobile || mobile === doc.sections?.contact?.mobile)) {
      throw badInput('Enter the new mobile, the one linked to your Aadhaar');
    }
    const provider = providerFor('aadhaar_otp');
    if (!provider) throw new ApiError(503, 'AADHAAR_OFF', 'Aadhaar OTP checks are not switched on yet');
    const check = new HolderCheck({
      userId: req.user.sub,
      purpose,
      mobile,
      provider: provider.name,
      requestId: 'pending',
      expiresAt: new Date(Date.now() + CHECK_MS),
    });
    // Digio sends the OTP flow to the mobile it is given: the new one when changing it.
    const started = await provider.start('aadhaar_otp', purpose === 'mobile' ? withMobile(doc, mobile) : doc, check);
    check.requestId = started.requestId;
    await check.save();
    res.status(201).json({data: {...started, checkId: check._id}});
  },
);

/**
 * The check behind `checkId`, once Digio says it passed for this holder's own Aadhaar (and, for a new mobile, that
 * mobile is the one linked to it). Taken in one conditional update, so it works once.
 */
async function passed(req, purpose, doc) {
  const id = req.body.checkId;
  const c =
    isId(id) &&
    (await HolderCheck.findOne({
      _id: id,
      userId: req.user.sub,
      purpose,
      usedAt: null,
      expiresAt: {$gt: new Date()},
    }));
  if (!c) throw notFound('Start the Aadhaar OTP again');
  const {outcome, facts} = await providerNamed(c.provider).check(c.requestId);
  if (outcome === 'pending') throw conflict('PENDING', 'Finish the Aadhaar OTP first');
  if (outcome !== 'passed') throw badInput('The Aadhaar OTP did not pass');
  const target = purpose === 'mobile' ? withMobile(doc, c.mobile) : doc;
  const mismatch = mismatchOf(facts, target);
  if (mismatch) throw badInput(mismatch);
  // A new mobile must be shown by Aadhaar itself; when Digio does not say, the team checks it (a change request).
  if (purpose === 'mobile' && sameMobile(facts.mobile, c.mobile) !== true) {
    throw badInput(
      'Aadhaar did not confirm this mobile. Ask for the change in Change details and our team will check.',
    );
  }
  const took = await HolderCheck.updateOne({_id: c._id, usedAt: null}, {$set: {usedAt: new Date()}});
  if (!took.modifiedCount) throw conflict('USED', 'This Aadhaar OTP was already used');
  return c;
}

const own = async (req, status) => {
  const doc = await Identity.findOne({userId: req.user.sub, status}).lean();
  if (!doc) throw conflict('WRONG_STATUS', 'This is not open for your Bharat ID right now');
  return doc;
};

/** A new PIN after an Aadhaar OTP, when the old one is forgotten. Clears any lockout. */
holderRoutes.post(
  '/pin/reset',
  validate(z.object({checkId: z.string().max(40), pin: z.string().max(6)})),
  async (req, res) => {
    const problem = pinProblem(req.body.pin);
    if (problem) throw badInput(problem);
    const doc = await own(req, 'approved');
    await passed(req, 'pin', doc);
    await Identity.updateOne(
      {_id: doc._id},
      {
        $set: {'pin.hash': await hashPin(req.body.pin), 'pin.setAt': new Date(), 'pin.fails': 0},
        $unset: {'pin.lockedUntil': 1},
      },
    );
    holderSafety(
      doc,
      'pin',
      'PIN reset',
      'Your Bharat ID PIN was reset after an Aadhaar OTP. Not you? Freeze your ID now.',
    );
    res.json({data: {reset: true}});
  },
);

/** Freezes the holder's own issued ID at once: signing in, sharing, checks by businesses, One, Vault and Capital stop. */
holderRoutes.post('/freeze', async (req, res) => {
  const doc = await Identity.findOneAndUpdate(
    {userId: req.user.sub, status: 'approved'},
    {$set: {status: 'frozen', frozenAt: new Date()}},
    {new: true},
  );
  if (!doc) throw conflict('WRONG_STATUS', 'Only an issued, live Bharat ID can be frozen');
  holderSafety(
    doc,
    'status',
    'Frozen',
    'Your Bharat ID is frozen. Open it again with an Aadhaar OTP from your dashboard.',
  );
  res.json({data: doc});
});

holderRoutes.post('/unfreeze', validate(z.object({checkId: z.string().max(40)})), async (req, res) => {
  const doc = await own(req, 'frozen');
  await passed(req, 'unfreeze', doc);
  const opened = await Identity.findOneAndUpdate(
    {_id: doc._id, status: 'frozen'},
    {$set: {status: 'approved'}, $unset: {frozenAt: 1}},
    {new: true},
  );
  if (!opened) throw conflict('WRONG_STATUS', 'Your Bharat ID is not frozen');
  holderSafety(opened, 'status', 'Open again', 'Your Bharat ID works again. Not you? Freeze it now.');
  res.json({data: opened});
});

/** The mobile on the ID, changed to the one Aadhaar now shows. */
holderRoutes.post('/mobile', validate(z.object({checkId: z.string().max(40)})), async (req, res) => {
  const doc = await own(req, 'approved');
  const c = await passed(req, 'mobile', doc);
  const saved = await Identity.findOneAndUpdate(
    {_id: doc._id, status: 'approved'},
    {$set: {'sections.contact.mobile': c.mobile}},
    {new: true},
  );
  holderSafety(
    saved,
    'status',
    'Mobile changed',
    `The mobile on your Bharat ID is now the one ending ${c.mobile.slice(-4)}. Not you? Freeze your ID now.`,
  );
  res.json({data: saved});
});

/** Everything this service keeps about the holder, as one JSON file (never a PIN hash or a Digio token). */
holderRoutes.get('/me/export', async (req, res) => {
  const userId = req.user.sub;
  const [doc, consents, log, changes] = await Promise.all([
    Identity.findOne({userId}),
    Consent.find({userId}, {__v: 0}).lean(),
    AccessLog.find({userId}, {ip: 0, __v: 0}).lean(),
    ChangeRequest.find({userId}, {__v: 0}).lean(),
  ]);
  if (!doc) throw notFound('No Bharat ID application on this account');
  res.set({
    'content-type': 'application/json',
    'content-disposition': 'attachment; filename="my-bharat-id.json"',
    'cache-control': 'no-store',
  });
  res.send(
    JSON.stringify(
      {
        exportedAt: new Date(),
        bharatId: doc.toJSON(),
        sharing: consents,
        checksByBusinesses: log,
        changeRequests: changes,
      },
      null,
      2,
    ),
  );
});

/** The card's signed QR token (lib/qr.js), checkable offline with Pirento's public key. */
holderRoutes.get('/me/qr', async (req, res) => {
  const doc = await own(req, 'approved');
  res.set('cache-control', 'no-store').json({
    data: {
      token: qrToken({
        bharatId: doc.bharatId,
        name: publicName(doc.fullName),
        state: doc.state,
        issuedAt: doc.issuedAt,
      }),
    },
  });
});
