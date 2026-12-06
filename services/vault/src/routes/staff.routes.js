// The team's legacy desk (admin → Vault). Staff see where each plan stands and who to call, never what is inside a
// vault. A case moves: call-nominee → nominee-reached (after a call) → verified (death certificate checked with the
// issuing body through API Setu and read by Pirento AI, or checked by hand) → released (superadmins only; the nominee gets a link) → closed. A call that
// finds the owner well returns the case to active. After release, staff help the nominee claim each insurance
// policy the owner released, and see only its insurer, policy number and cover to do so.
import crypto from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {BHARAT_ID_NOMINEE, DEATH_ISSUERS, LEGACY} from '@pirento/shared';
import {
  ACCESS,
  ApiError,
  audit,
  callService,
  conflict,
  isId,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {apisetuOn, config} from '../config.js';
import {Legacy} from '../models/Legacy.js';
import {Person} from '../models/Person.js';
import {VaultPlan} from '../models/VaultPlan.js';
import {Record} from '../models/Record.js';
import {hasAny, releasedTo} from '../lib/release.js';
import {hashToken} from '../lib/checkin.js';
import {contactsOf, mobileOf} from '../lib/contacts.js';
import {logAction} from '../lib/log.js';
import {openFields} from './record.routes.js';
import {fetchDeathCertificate, readCertificate} from '../lib/apisetu.js';
import {caseCalled, caseReadyToRelease, caseReleased, nomineeText} from '../lib/notices.js';

export const staffRoutes = Router();
staffRoutes.use('/staff', requireAuth, requireRole(...ACCESS.vault));

const RELEASE_DAYS = 30;
const INSURANCE = ['insurance', 'health-insurance'];

staffRoutes.get('/staff/cases', async (req, res) => {
  const stage = LEGACY.stages.includes(req.query.stage) ? req.query.stage : undefined;
  const filter = stage ? {stage} : {stage: {$ne: 'active'}}; // the queue: every case that needs the team
  const [items, counts] = await Promise.all([
    Legacy.find(filter, {
      userId: 1,
      stage: 1,
      lastSeenAt: 1,
      reminders: 1,
      remindedAt: 1,
      consentAt: 1,
      calls: 1,
      updatedAt: 1,
    })
      .sort({lastSeenAt: 1})
      .limit(200)
      .lean(),
    Legacy.aggregate([{$group: {_id: '$stage', n: {$sum: 1}}}]),
  ]);
  res.json({
    data: {
      items: items.map(({calls, ...c}) => ({...c, calls: calls?.length ?? 0})),
      counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
    },
  });
});

async function caseOf(req) {
  const plan = isId(req.params.id) && (await Legacy.findById(req.params.id));
  if (!plan) throw notFound('No such case');
  return plan;
}

/** One case: its plan, who to call (full mobiles, from Bharat ID), and after release the policies to claim. */
staffRoutes.get('/staff/cases/:id', async (req, res) => {
  const plan = await caseOf(req);
  const contacts = await contactsOf(plan.userId);
  const policies =
    plan.stage === 'released' || plan.stage === 'closed'
      ? (await Record.find({userId: plan.userId, release: true, kind: {$in: INSURANCE}})).map((r) => {
          const f = openFields(r);
          return {
            recordId: String(r._id),
            title: r.title,
            kind: r.kind,
            insurer: f.insurer,
            policyNo: f.policyNo,
            cover: f.cover,
          };
        })
      : [];
  await audit(req, 'vault.case.view', String(plan._id));
  const {release, ...rest} = plan.toObject();
  res.json({
    data: {
      ...rest,
      release: release && {at: release.at, expiresAt: release.expiresAt, openedAt: release.openedAt},
      contacts,
      policies,
    },
  });
});

staffRoutes.post(
  '/staff/cases/:id/call',
  validate(
    z.object({outcome: z.enum(['no-answer', 'reached', 'owner-well']), note: z.string().trim().max(500).default('')}),
  ),
  async (req, res) => {
    const plan = await caseOf(req);
    if (!['call-nominee', 'nominee-reached', 'reminding'].includes(plan.stage)) {
      throw conflict('WRONG_STAGE', 'This case is not waiting for a call');
    }
    const call = {at: new Date(), by: req.user.sub, outcome: req.body.outcome, note: req.body.note};
    const set =
      req.body.outcome === 'owner-well'
        ? {stage: 'active', lastSeenAt: new Date(), reminders: 0}
        : req.body.outcome === 'reached'
          ? {stage: 'nominee-reached'}
          : {};
    const done = await Legacy.updateOne({_id: plan._id, stage: plan.stage}, {$push: {calls: call}, $set: set});
    if (done.modifiedCount) caseCalled(plan);
    if (!done.modifiedCount) throw conflict('CHANGED', 'This case just changed; reload it');
    await logAction(plan.userId, `call.${req.body.outcome}`, {by: 'staff'});
    await audit(req, `vault.call.${req.body.outcome}`, String(plan._id));
    res.json({data: {stage: set.stage ?? plan.stage}});
  },
);

/** Who can check a certificate through API Setu, for the team's form. */
staffRoutes.get('/staff/certificate-issuers', (_req, res) => {
  res.json({data: {apisetu: apisetuOn(), issuers: DEATH_ISSUERS}});
});

/**
 * The death certificate. With an issuer and its details, API Setu asks that body for the certificate and Pirento AI
 * reads the name on it: a certificate that is not found, or whose name is not the owner's, is refused. Without
 * them, the team records a certificate it checked by hand against the original.
 */
staffRoutes.post(
  '/staff/cases/:id/certificate',
  validate(
    z.union([
      z.object({issuer: z.string().max(40), params: z.record(z.string(), z.string().max(60))}),
      z.object({
        number: z.string().trim().min(3, 'Enter the certificate number').max(60),
        issuedBy: z.string().trim().min(2, 'Who issued it').max(120),
        date: z.iso.date(),
      }),
    ]),
  ),
  async (req, res) => {
    const plan = await caseOf(req);
    if (plan.stage !== 'nominee-reached')
      throw conflict('WRONG_STAGE', 'Reach the nominee before recording the certificate');
    let certificate;
    if (req.body.issuer) {
      const found = await fetchDeathCertificate(req.body.issuer, req.body.params);
      if (!found) throw new ApiError(404, 'NO_CERTIFICATE', 'The issuer has no death certificate with these details');
      const {name} = await contactsOf(plan.userId);
      const read = await readCertificate(found.pdf, name);
      if (read && !read.match) {
        throw conflict(
          'NAME_MISMATCH',
          `The certificate is for "${read.name || 'someone else'}", not ${name}. Check it by hand.`,
        );
      }
      certificate = {
        number: found.number,
        issuedBy: found.issuer.name,
        date: read?.dateOfDeath || undefined,
        method: 'api-setu',
        issuer: found.issuer.id,
        txnId: found.txnId,
        pdfHash: crypto.createHash('sha256').update(found.pdf).digest('hex'),
        read: read ?? undefined,
      };
    } else {
      certificate = {...req.body, method: 'manual'};
    }
    certificate = {...certificate, verifiedBy: req.user.sub, verifiedAt: new Date()};
    const done = await Legacy.updateOne(
      {_id: plan._id, stage: 'nominee-reached'},
      {$set: {stage: 'verified', certificate}},
    );
    if (!done.modifiedCount) throw conflict('CHANGED', 'This case just changed; reload it');
    await logAction(plan.userId, `certificate.${certificate.method}`, {target: certificate.number, by: 'staff'});
    await audit(req, 'vault.certificate', String(plan._id));
    caseReadyToRelease(plan, certificate);
    res.json({data: {stage: 'verified', certificate}});
  },
);

/**
 * Releases the vault: a 30-day link texted to each nominee who receives something (the Bharat ID nominee, and each
 * nominee the owner added). `skip`: nominees the team could not reach or who have died; their items go to the
 * nominee the owner named as their backup.
 */
staffRoutes.post(
  '/staff/cases/:id/release',
  requireRole(...ACCESS.vaultRelease),
  // No body means nobody is skipped.
  validate(z.object({skip: z.array(z.string().max(40)).max(20).optional()}).optional()),
  async (req, res) => {
    const plan = await caseOf(req);
    if (plan.stage !== 'verified') throw conflict('WRONG_STAGE', 'Verify the death certificate first');
    const skipped = req.body?.skip ?? [];
    const [contacts, people] = await Promise.all([
      contactsOf(plan.userId),
      Person.find({userId: plan.userId, role: 'nominee'}),
    ]);
    const candidates = [
      ...(/^\d{10}$/.test(contacts.nominee.mobile) ? [{personId: BHARAT_ID_NOMINEE, ...contacts.nominee}] : []),
      ...people.map((p) => ({personId: String(p._id), name: p.name, relation: p.relation, mobile: mobileOf(p)})),
    ].filter((c) => !skipped.includes(c.personId));
    const tokens = [];
    const releases = [];
    for (const c of candidates) {
      if (!hasAny(await releasedTo(plan.userId, c.personId, skipped))) continue;
      const token = crypto.randomBytes(24).toString('base64url');
      tokens.push({...c, token});
      releases.push({...c, tokenHash: hashToken(token)});
    }
    if (!releases.length) throw conflict('NO_NOMINEE', 'Nobody receives anything: check the nominees and skips');
    const now = new Date();
    const release = {by: req.user.sub, at: now, expiresAt: new Date(now.getTime() + RELEASE_DAYS * 86_400_000)};
    const claims = (await Record.find({userId: plan.userId, release: true, kind: {$in: INSURANCE}}, {title: 1})).map(
      (r) => ({recordId: String(r._id), title: r.title, status: 'not-started', at: now}),
    );
    const done = await Legacy.updateOne(
      {_id: plan._id, stage: 'verified'},
      {$set: {stage: 'released', release, releases, skipped, claims}},
    );
    if (!done.modifiedCount) throw conflict('WRONG_STAGE', 'Verify the death certificate first');
    const links = [];
    for (const t of tokens) {
      const link = `${config.siteUrl}/vault/release/${t.token}`;
      await nomineeText(t.mobile, contacts.name, link);
      links.push({name: t.name, relation: t.relation, link});
    }
    caseReleased(plan);
    await logAction(plan.userId, 'released', {target: `${links.length} nominee(s)`, by: 'staff'});
    await audit(req, 'vault.release', String(plan._id));
    // The links also come back, so the team can share them on a call if a text does not arrive.
    res.json({data: {stage: 'released', links, expiresAt: release.expiresAt}});
  },
);

/** The nominees of a case, so the release can skip someone unreachable (names and relation only). */
staffRoutes.get('/staff/cases/:id/nominees', async (req, res) => {
  const plan = await caseOf(req);
  const [contacts, people] = await Promise.all([
    contactsOf(plan.userId),
    Person.find({userId: plan.userId, role: 'nominee'}, {name: 1, relation: 1, backupFor: 1}).lean(),
  ]);
  res.json({
    data: [
      {_id: BHARAT_ID_NOMINEE, name: contacts.nominee.name, relation: contacts.nominee.relation, bharatId: true},
      ...people.map((p) => ({_id: p._id, name: p.name, relation: p.relation, backupFor: p.backupFor})),
    ],
  });
});

/** Pirento AI's summary of a case for the team (stage, calls, certificate, release, claims; never vault contents). */
staffRoutes.post('/staff/cases/:id/ai-summary', async (req, res) => {
  const plan = await caseOf(req);
  const out = await callService(
    config.aiUrl,
    '/internal/jobs/vaultCaseSummary',
    {
      input: {
        stage: plan.stage,
        lastSeenAt: plan.lastSeenAt,
        reminders: plan.reminders,
        calls: plan.calls.map(({at, outcome, note}) => ({at, outcome, note})),
        certificate: plan.certificate?.verifiedAt
          ? {
              method: plan.certificate.method,
              issuedBy: plan.certificate.issuedBy,
              nameMatched: plan.certificate.read?.match ?? null,
            }
          : null,
        release: plan.release?.at
          ? {
              at: plan.release.at,
              nominees: plan.releases?.length ?? 1,
              opened: plan.releases?.filter((r) => r.openedAt).length ?? 0,
            }
          : null,
        claims: plan.claims.map(({title, status, note}) => ({title, status, note})),
      },
    },
    {timeoutMs: 90_000},
  );
  await audit(req, 'vault.ai-summary', String(plan._id));
  res.json({data: out});
});

/** Insurance claims the team helps the nominee with, one per released policy. */
staffRoutes.patch(
  '/staff/cases/:id/claims/:recordId',
  validate(
    z.object({
      status: z.enum(['not-started', 'filed', 'paid', 'refused']),
      note: z.string().trim().max(500).default(''),
    }),
  ),
  async (req, res) => {
    const plan = await caseOf(req);
    const done = await Legacy.updateOne(
      {_id: plan._id, 'claims.recordId': req.params.recordId},
      {$set: {'claims.$.status': req.body.status, 'claims.$.note': req.body.note, 'claims.$.at': new Date()}},
    );
    if (!done.matchedCount) throw notFound('No such claim');
    await audit(req, `vault.claim.${req.body.status}`, String(plan._id));
    res.json({data: {status: req.body.status}});
  },
);

staffRoutes.post('/staff/cases/:id/close', async (req, res) => {
  const plan = await caseOf(req);
  const done = await Legacy.updateOne(
    {_id: plan._id, stage: 'released'},
    {$set: {stage: 'closed', closedAt: new Date()}},
  );
  if (!done.modifiedCount) throw conflict('WRONG_STAGE', 'Only a released case can be closed');
  await audit(req, 'vault.close', String(plan._id));
  res.json({data: {stage: 'closed'}});
});

// ── Vault plans (superadmins): price in paise, months, room, nominees and family members ──

const planBody = z.object({
  name: z.string().trim().min(2).max(40),
  price: z.number().int().min(100),
  months: z.number().int().min(1).max(24),
  storageMb: z.number().int().min(1).max(100_000),
  nominees: z.number().int().min(1).max(20),
  family: z.number().int().min(0).max(20),
  active: z.boolean().default(true),
});

staffRoutes.get('/staff/plans', requireRole('superadmin'), async (_req, res) => {
  res.json({data: await VaultPlan.find().sort({price: 1}).lean()});
});

staffRoutes.post('/staff/plans', requireRole('superadmin'), validate(planBody), async (req, res) => {
  const plan = await VaultPlan.create(req.body);
  await audit(req, 'vault.plan.add', String(plan._id), plan.name);
  res.status(201).json({data: plan});
});

/** A change applies to plans bought from now; a running plan keeps what was bought. */
staffRoutes.put('/staff/plans/:planId', requireRole('superadmin'), validate(planBody), async (req, res) => {
  const plan = isId(req.params.planId) && (await VaultPlan.findByIdAndUpdate(req.params.planId, req.body, {new: true}));
  if (!plan) throw notFound('No such plan');
  await audit(req, 'vault.plan.change', String(plan._id), plan.name);
  res.json({data: plan});
});
