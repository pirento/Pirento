// Called by other services: forget a deleted account, find who holds an issued Bharat ID, and whether someone has one.
import {Router} from 'express';
import {kycDone} from '@pirento/shared';
import {nextStep} from '../lib/reminders.js';
import {z} from 'zod';
import {exportRoute, notFound, requireInternal, validate} from '@pirento/shared/server';
import {Identity} from '../models/Identity.js';
import {HolderCheck} from '../models/HolderCheck.js';
import {checkOwnPin, checkPin} from '../lib/pin.js';
import {KycVideo} from '../models/KycVideo.js';
import {ApiKey} from '../models/ApiKey.js';
import {Business} from '../models/Business.js';
import {Consent} from '../models/Consent.js';
import {AccessLog} from '../models/AccessLog.js';
import {AuthSession} from '../models/AuthSession.js';
import {ChangeRequest} from '../models/ChangeRequest.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

/** The person's own records for their data download (auth's /auth/me/export). */
exportRoute(internalRoutes, (userId) => ({
  // The same as the holder's own download (/identity/me/export): toJSON leaves out what never goes out.
  bharatId: Identity.findOne({userId}).then((d) => d?.toJSON() ?? null),
  sharing: Consent.find({userId}),
  checksByBusinesses: AccessLog.find({userId}).select('-ip'),
  changeRequests: ChangeRequest.find({userId}),
}));

internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  // A business account closes: its keys stop, its contact details go. Consents given by this person end.
  const businesses = await Business.find({userId}, {_id: 1});
  await Promise.all([
    Identity.deleteOne({userId}),
    KycVideo.deleteOne({userId}),
    ChangeRequest.deleteMany({userId}),
    HolderCheck.deleteMany({userId}), // a new mobile waiting in an Aadhaar check is theirs
    ApiKey.updateMany(
      {businessId: {$in: businesses.map((b) => String(b._id))}, revokedAt: null},
      {$set: {revokedAt: new Date()}},
    ),
    Business.updateMany(
      {userId},
      {
        $set: {
          status: 'closed',
          'request.contactName': '',
          'request.email': `deleted-${userId}@deleted.invalid`,
          'request.mobile': '',
        },
        $unset: {open: 1},
      },
    ),
  ]);
  // In order: end them first, then drop the link to the person.
  await Consent.updateMany(
    {userId, status: {$in: ['pending', 'approved']}},
    {$set: {status: 'revoked', decidedAt: new Date()}},
  );
  await Consent.updateMany({userId}, {$unset: {userId: 1}});
  // Checks of this person stay as a business's record, without the link to them.
  await Promise.all([
    AccessLog.updateMany({userId}, {$unset: {userId: 1}}),
    AuthSession.updateMany({userId}, {$unset: {userId: 1}}),
  ]);
  res.json({data: {forgotten: true}});
});

/** Who holds an issued Bharat ID, for signing in with it. Only approved IDs count. */
internalRoutes.post(
  '/internal/owner',
  validate(z.object({bharatId: z.string().regex(/^\d{10}$/)})),
  async (req, res) => {
    const doc = await Identity.findOne({bharatId: req.body.bharatId, status: 'approved'}, {userId: 1});
    if (!doc) throw notFound('No issued Bharat ID has that number');
    res.json({data: {userId: doc.userId}});
  },
);

/** Whether this account holds an issued Bharat ID (Pirento One and Vault need one). */
/** Whether the account's Bharat ID is issued and live, with the name and last four for a certificate that shows them. */
internalRoutes.post('/internal/issued', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const doc = await Identity.findOne(
    {userId: req.body.userId, status: 'approved'},
    {bharatId: 1, 'sections.personal.fullName': 1},
  ).lean();
  res.json({
    data: {issued: Boolean(doc), name: doc?.sections?.personal?.fullName ?? '', last4: doc?.bharatId?.slice(-4) ?? ''},
  });
});

/** Pirento sign-in with Bharat ID, PIN and date of birth: the account behind it, or the same refusal for any failure. */
internalRoutes.post(
  '/internal/pin-check',
  validate(z.object({bharatId: z.string().regex(/^\d{10}$/), pin: z.string().max(6), dob: z.string().max(10)})),
  async (req, res) => {
    const doc = await checkPin(req.body.bharatId, req.body.pin, req.body.dob);
    res.json({data: {userId: doc.userId}});
  },
);

/** Pirento Vault: confirms an action with the account's own Bharat ID PIN (same lockout as signing in). */
internalRoutes.post(
  '/internal/pin-verify',
  validate(
    z.object({
      userId: z.string().min(1).max(40),
      pin: z.string().max(6),
      dob: z.string().max(10).optional(), // Pirento Capital asks for the date of birth with the PIN
    }),
  ),
  async (req, res) => {
    const doc = await checkOwnPin(req.body.userId, req.body.pin, req.body.dob);
    res.json({data: {ok: true, bharatId: doc.bharatId}});
  },
);

/** Pirento Vault's family sharing: the account behind an issued Bharat ID, and the name on it. */
internalRoutes.post('/internal/holder', validate(z.object({bharatId: z.string().trim().max(20)})), async (req, res) => {
  const bharatId = req.body.bharatId.replace(/\s+/g, '');
  const doc = await Identity.findOne(
    {bharatId, status: 'approved'},
    {userId: 1, 'sections.personal.fullName': 1},
  ).lean();
  if (!doc) throw notFound('No issued Bharat ID with this number');
  res.json({data: {userId: doc.userId, name: doc.sections?.personal?.fullName ?? ''}});
});

/** Pirento Vault: the nominee and emergency contact from the account's issued Bharat ID, to release to and to call. */
internalRoutes.post(
  '/internal/vault-contacts',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const doc = await Identity.findOne({userId: req.body.userId, status: 'approved'}).lean();
    if (!doc) throw notFound('No issued Bharat ID for this account');
    const n = doc.sections?.nominee ?? {};
    res.json({
      data: {
        bharatId: doc.bharatId,
        name: doc.sections?.personal?.fullName ?? '',
        nominee: {name: n.nomineeName ?? '', relation: n.nomineeRelation ?? '', mobile: n.nomineeMobile ?? ''},
        emergency: {name: n.emergencyName ?? '', mobile: n.emergencyMobile ?? ''},
      },
    });
  },
);

/** What Digio's Account Aggregator needs to find the owner's accounts: name, mobile, PAN and birth date. */
internalRoutes.post(
  '/internal/aa-profile',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const doc = await Identity.findOne({userId: req.body.userId, status: 'approved'}).lean();
    if (!doc) throw notFound('No issued Bharat ID for this account');
    const s = doc.sections ?? {};
    res.json({
      data: {
        name: s.personal?.fullName ?? '',
        mobile: s.contact?.mobile ?? '',
        pan: s.documents?.pan ?? '',
        dob: s.personal?.dob ?? '',
      },
    });
  },
);

/** Pirento Capital's credit profile: whether the ID is live, KYC done, and since when. No details. */
internalRoutes.post(
  '/internal/capital-profile',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const doc = await Identity.findOne(
      {userId: req.body.userId},
      {status: 1, bharatId: 1, issuedAt: 1, digio: 1, kyc: 1, sections: 1, level: 1},
    ).lean();
    res.json({
      data: {
        status: doc?.status ?? 'none',
        bharatId: doc?.bharatId ?? null,
        issuedAt: doc?.issuedAt ?? null,
        kycDone: Boolean(doc && kycDone(doc)),
        level: doc?.status === 'approved' ? (doc.level ?? 'full') : null, // basic until the video KYC is checked
        name: doc?.sections?.personal?.fullName ?? '',
        mobile: doc?.sections?.contact?.mobile ?? '',
      },
    });
  },
);

internalRoutes.post(
  '/internal/assistant',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const doc = await Identity.findOne({userId: req.body.userId}).sort({createdAt: -1}).lean();
    res.json({
      data: doc
        ? {
            status: doc.status,
            issued: doc.status === 'approved',
            nextStep: ['draft', 'rejected'].includes(doc.status) ? nextStep(doc) : null,
          }
        : {status: 'not started', issued: false, nextStep: 'Start your application at /bharat-id/dashboard/apply'},
    });
  },
);

/** Pirento AI's admin answers: applications by status, and how many wait for review. No personal details. */
internalRoutes.post('/internal/staff-summary', validate(z.object({}).passthrough()), async (_req, res) => {
  const counts = await Identity.aggregate([{$group: {_id: '$status', n: {$sum: 1}}}]);
  res.json({data: {applicationsByStatus: Object.fromEntries(counts.map((c) => [c._id, c.n]))}});
});

/** Admin → Notifications → Broadcast to holders (or not) of an issued Bharat ID: every holder's account id. */
// shortcut: one answer with every holder's id, fine to ~100k holders; page it past that.
internalRoutes.post('/internal/holders', async (_req, res) => {
  res.json({data: await Identity.distinct('userId', {status: 'approved'})});
});
