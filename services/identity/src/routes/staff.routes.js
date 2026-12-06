// The team's side: review applications with their Digio KYC and signed declaration, decide.
import {Router} from 'express';
import {z} from 'zod';
import {bharatIdFromSeq, isBharatId} from '@pirento/shared';
import {
  ACCESS,
  audit,
  badInput,
  callService,
  conflict,
  decrypt,
  isId,
  nextSeq,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {Identity} from '../models/Identity.js';
import {KycVideo} from '../models/KycVideo.js';
import {kycMedia, signedDocument} from '../lib/digio.js';
import {KYC_DONE, idLevelOf, identityChecked} from '@pirento/shared';
import {UNSIGN, refreshKyc, refreshSign, signed} from '../lib/verification.js';
import {flagsFor, lookalikes} from '../lib/flags.js';
import {applicationDecided, idHeld, reviewed, upgradeDecided} from '../lib/notices.js';

export const staffRoutes = Router();
staffRoutes.use('/staff', requireAuth, requireRole(...ACCESS.identity));

const QUEUES = ['submitted', 'approved', 'rejected', 'suspended', 'frozen'];

staffRoutes.get('/staff/queue', async (req, res) => {
  const status = QUEUES.includes(req.query.status) ? req.query.status : 'submitted';
  // ?mine=1: the ones this reviewer took; the oldest first either way, so nothing waits too long.
  const mine = req.query.mine === '1' ? {'reviewer.id': req.user.sub} : {};
  if (req.query.count === '1') return res.json({data: {count: await Identity.countDocuments({status, ...mine})}});
  res.json({
    data: await Identity.find({status, ...mine})
      .sort({submittedAt: 1})
      .limit(200),
  });
});

/** A reviewer takes a submitted application (or takes it back), so two do not review the same one. */
staffRoutes.patch('/staff/:id/take', validate(z.object({take: z.boolean().default(true)})), async (req, res) => {
  if (!isId(req.params.id)) throw notFound('Application not found');
  const me = {id: req.user.sub, email: req.user.email, at: new Date()};
  const doc = req.body.take
    ? await Identity.findOneAndUpdate(
        {_id: req.params.id, status: 'submitted', $or: [{'reviewer.id': {$exists: false}}, {'reviewer.id': me.id}]},
        {$set: {reviewer: me}},
        {new: true},
      )
    : await Identity.findOneAndUpdate({_id: req.params.id, 'reviewer.id': me.id}, {$unset: {reviewer: 1}}, {new: true});
  if (!doc) throw conflict('TAKEN', 'Another reviewer has it, or it is no longer waiting');
  await audit(req, req.body.take ? 'identity.take' : 'identity.release', String(doc._id));
  res.json({data: doc});
});

/**
 * Pirento AI reads an application with Digio's answer and the warning signs, and lists what does not agree, for the
 * reviewer. It never decides; the reviewer does.
 */
staffRoutes.post('/staff/:id/ai-review', async (req, res) => {
  const doc = isId(req.params.id) && (await Identity.findById(req.params.id).lean());
  if (!doc) throw notFound('Application not found');
  const filter = lookalikes(doc);
  const others = filter ? await Identity.find(filter).limit(20).lean() : [];
  const out = await callService(
    config.aiUrl,
    '/internal/jobs/idReview',
    {
      input: {
        status: doc.status,
        level: doc.level,
        sections: doc.sections, // already reduced: Aadhaar and bank keep only their last 4 digits
        digio: {
          kycStatus: doc.digio?.kycStatus ?? null,
          mobileMatch: doc.digio?.mobileMatch ?? null,
          kycMismatch: doc.digio?.kycMismatch ?? null,
          declaration: doc.digio?.docStatus ?? null,
        },
        aadhaarCheck: doc.aadhaarCheck ?? null,
        warningSigns: flagsFor(doc, others),
      },
    },
    {timeoutMs: 90_000},
  );
  audit(req, 'identity.ai-review', String(doc._id));
  res.json({data: out});
});

/** One person's application status, for the admin user page (no form answers). */
/** Warning signs for the reviewer (lib/flags.js): details shared with another person's application. */
staffRoutes.get('/staff/:id/flags', async (req, res) => {
  const doc = isId(req.params.id) && (await Identity.findById(req.params.id).lean());
  if (!doc) throw notFound('Application not found');
  const filter = lookalikes(doc);
  const others = filter
    ? await Identity.find(filter, {userId: 1, status: 1, bharatId: 1, sections: 1}).limit(20).lean()
    : [];
  res.json({data: flagsFor(doc, others)});
});

/**
 * Fraud signals across every application past draft: one PAN or one mobile on more than one person's application.
 * The key itself is masked; reviewers open the applications to see the rest.
 */
staffRoutes.get('/staff/signals', async (_req, res) => {
  const shared = (field, label) =>
    Identity.aggregate([
      {$match: {status: {$ne: 'draft'}, [field]: {$nin: [null, '']}}},
      {
        $group: {
          _id: '$' + field,
          people: {$addToSet: '$userId'},
          apps: {$push: {id: '$_id', status: '$status', bharatId: '$bharatId'}},
        },
      },
      {$match: {'people.1': {$exists: true}}},
      {$limit: 50},
    ]).then((rows) => rows.map((r) => ({signal: label, key: `•••• ${String(r._id).slice(-4)}`, applications: r.apps})));
  const [pan, mobile] = await Promise.all([
    shared('sections.documents.pan', 'Same PAN'),
    shared('sections.contact.mobile', 'Same mobile'),
  ]);
  res.json({data: [...pan, ...mobile]});
});

/** A Bharat ID typed into the staff search: whose it is, and its state (no form answers). */
staffRoutes.get('/staff/find', async (req, res) => {
  const bid = String(req.query.bharatId ?? '').replace(/\s/g, '');
  if (!isBharatId(bid)) return res.json({data: null});
  res.json({data: await Identity.findOne({bharatId: bid}, {userId: 1, status: 1, bharatId: 1}).lean()});
});

staffRoutes.get('/staff/user/:userId', async (req, res) => {
  const doc = await Identity.findOne(
    {userId: req.params.userId},
    {status: 1, bharatId: 1, submittedAt: 1, issuedAt: 1, reason: 1},
  );
  res.json({data: doc});
});

const findApp = async (id) => {
  const doc = isId(id) && (await Identity.findById(id));
  if (!doc) throw notFound('Application not found');
  return doc;
};

/** Asks Digio again how the KYC and the signature stand (webhooks can lag, above all in sandbox). */
staffRoutes.post('/staff/:id/refresh', async (req, res) => {
  const doc = await findApp(req.params.id);
  res.json({data: await refreshSign(await refreshKyc(doc))});
});

/** Streams one file of the Digio KYC (the video, a selfie, a document). Only files of this application's steps. */
staffRoutes.get('/staff/:id/media/:fileId', async (req, res) => {
  const doc = await findApp(req.params.id);
  if (!doc.digio?.kycActions?.some((a) => a.fileId === req.params.fileId)) throw notFound('No such file');
  const file = await kycMedia(req.params.fileId);
  res.set({
    'content-type': file.headers.get('content-type') ?? 'application/octet-stream',
    'cache-control': 'no-store',
    'content-disposition': 'inline',
  });
  res.send(Buffer.from(await file.arrayBuffer()));
});

/** The signed, e-stamped declaration. */
staffRoutes.get('/staff/:id/declaration', async (req, res) => {
  const doc = await findApp(req.params.id);
  if (!signed(doc)) throw notFound('The declaration is not signed');
  const file = await signedDocument(doc.digio.docId);
  res.set({'content-type': 'application/pdf', 'cache-control': 'no-store', 'content-disposition': 'inline'});
  res.send(Buffer.from(await file.arrayBuffer()));
});

/** Streams a video recorded on Pirento before KYC moved to Digio. Never cached. */
staffRoutes.get('/staff/:id/video', async (req, res) => {
  const doc = isId(req.params.id) && (await Identity.findById(req.params.id));
  const video = doc && (await KycVideo.findOne({userId: doc.userId}));
  if (!video) throw notFound('No video for this application');
  res.set({'content-type': video.type, 'cache-control': 'no-store', 'content-disposition': 'inline'});
  res.send(decrypt(config.kycKey, video));
});

staffRoutes.patch(
  '/staff/:id',
  validate(
    z.object({
      decision: z.enum(['approve', 'reject']),
      reason: z.string().trim().max(300).default(''),
      mobileChecked: z.boolean().default(false), // the reviewer saw the Aadhaar's mobile is the application's
    }),
  ),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Application not found');
    const {decision, reason} = req.body;
    // An application another reviewer took is theirs to decide (a superadmin may step in).
    const taken = await Identity.findOne({_id: req.params.id}, {reviewer: 1}).lean();
    if (taken?.reviewer?.id && taken.reviewer.id !== req.user.sub && req.user.role !== 'superadmin') {
      throw conflict('TAKEN', `${taken.reviewer.email} is reviewing this one`);
    }
    if (decision === 'reject' && !reason) throw badInput('Tell the applicant why');
    // Read Digio again before deciding, so the Aadhaar's mobile is matched even if a webhook has not landed yet.
    const found = decision === 'approve' && (await findApp(req.params.id));
    const app = found && found.digio?.kycId ? await refreshKyc(found).catch(() => found) : found;
    if (decision === 'approve') {
      // Older applications carry a video recorded on Pirento; newer ones must have passed Digio's KYC and signed.
      // A shop-started one may pass on its Aadhaar OTP check and is issued Basic until the video KYC.
      if (!app.kyc?.recordedAt && !(identityChecked(app) && signed(app))) {
        throw conflict('NOT_VERIFIED', 'The identity check is not finished or the declaration is not signed on Digio');
      }
      if (!app.kyc?.recordedAt && !mobileConfirmed(app) && !req.body.mobileChecked)
        throw conflict(
          'CHECK_MOBILE',
          'Digio did not say which mobile is on the Aadhaar. Check it is the application’s mobile, then tick to confirm.',
        );
    }

    const set =
      decision === 'approve'
        ? {
            status: 'approved',
            bharatId: bharatIdFromSeq(await nextSeq('bharat')),
            issuedAt: new Date(),
            level: app.kyc?.recordedAt ? 'full' : idLevelOf(app),
          }
        : {status: 'rejected', reason};
    // Conditional on 'submitted': a second click cannot issue a second ID.
    // A sent-back application is signed again after it is fixed, so the old signature goes.
    const doc = await Identity.findOneAndUpdate(
      {_id: req.params.id, status: 'submitted'},
      {$set: set, ...(decision === 'reject' && {$unset: UNSIGN})},
      {new: true},
    );
    if (!doc) throw conflict('CHANGED', 'This application was already decided');

    // Once the ID is issued the video has done its job: delete it, keep only the facts.
    if (decision === 'approve') {
      await KycVideo.deleteOne({userId: doc.userId});
      doc.set('kyc.deletedAt', new Date());
      await doc.save();
    }
    audit(req, `bharat-id.${decision}`, doc.bharatId ?? String(doc._id), reason);
    reviewed(`identity-${doc._id}`);
    applicationDecided(doc, decision, reason);
    res.json({data: doc});
  },
);

/** Basic Bharat IDs whose holder finished the video KYC, waiting for the team's check to become Full. */
staffRoutes.get('/staff/upgrades', async (_req, res) => {
  const docs = await Identity.find({status: 'approved', level: 'basic', 'digio.kycStatus': {$in: KYC_DONE}})
    .sort({updatedAt: 1})
    .limit(200);
  res.json({data: docs});
});

// Approving makes the ID Full (same number); sending it back clears the video KYC so the holder does it again.
const KYC_FIELDS = {
  'digio.kycId': 1,
  'digio.kycToken': 1,
  'digio.kycAt': 1,
  'digio.kycStatus': 1,
  'digio.kycActions': 1,
};
staffRoutes.patch(
  '/staff/:id/upgrade',
  validate(
    z.object({
      decision: z.enum(['approve', 'reject']),
      reason: z.string().trim().max(300).default(''),
      mobileChecked: z.boolean().default(false), // the reviewer saw the Aadhaar's mobile is the ID's
    }),
  ),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Bharat ID not found');
    const {decision, reason} = req.body;
    if (decision === 'reject' && !reason) throw badInput('Tell the holder why');
    if (decision === 'approve' && !req.body.mobileChecked) {
      const before = await Identity.findById(req.params.id);
      const current = before?.digio?.kycId ? await refreshKyc(before).catch(() => before) : before;
      if (current && current.digio?.mobileMatch !== true)
        throw conflict('CHECK_MOBILE', 'Digio did not confirm the Aadhaar’s mobile. Check it, then tick to confirm.');
    }
    const doc = await Identity.findOneAndUpdate(
      {_id: req.params.id, status: 'approved', level: 'basic', 'digio.kycStatus': {$in: KYC_DONE}},
      decision === 'approve'
        ? {$set: {level: 'full'}, $unset: {upgradeReason: 1}}
        : {$set: {upgradeReason: reason}, $unset: KYC_FIELDS},
      {new: true},
    );
    if (!doc) throw conflict('CHANGED', 'This upgrade was already decided');
    audit(req, `bharat-id.upgrade_${decision}`, doc.bharatId, reason);
    reviewed(`identity-upgrade-${doc._id}`);
    upgradeDecided(doc, decision, reason);
    res.json({data: doc});
  },
);

/** Digio confirmed the Aadhaar's mobile is the application's (in the video KYC or the shop's Aadhaar check). */
const mobileConfirmed = (app) => app.digio?.mobileMatch === true || app.aadhaarCheck?.mobileMatch === true;

// Suspending stops every use of an issued ID at once (sign-in, verify, business checks, One and Vault), since
// they all ask for 'approved'; restoring brings it back with the same number.
const HOLD = {suspend: ['approved', 'suspended'], restore: ['suspended', 'approved']};

staffRoutes.patch(
  '/staff/:id/hold',
  validate(z.object({action: z.enum(['suspend', 'restore']), reason: z.string().trim().max(300).default('')})),
  async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Application not found');
    const {action, reason} = req.body;
    if (action === 'suspend' && !reason) throw badInput('Say why the ID is suspended');
    const [from, to] = HOLD[action];
    const doc = await Identity.findOneAndUpdate(
      {_id: req.params.id, status: from},
      action === 'suspend'
        ? {$set: {status: to, suspension: {reason, at: new Date()}}}
        : {$set: {status: to}, $unset: {suspension: 1}},
      {new: true},
    );
    if (!doc) throw conflict('CHANGED', `This ID is not ${from}`);
    audit(req, `bharat-id.${action}`, doc.bharatId, reason);
    idHeld(doc, action, reason);
    res.json({data: doc});
  },
);
