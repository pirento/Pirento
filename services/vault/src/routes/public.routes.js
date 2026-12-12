// The vault's two doors without a sign-in. "I am here": the link in a check-in reminder. The release: a nominee
// opens what the owner left them with the link our team sent, after a code to the nominee's own mobile (the one in
// the owner's Bharat ID); a release link works for 30 days.
import crypto from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {BHARAT_ID_NOMINEE} from '@pirento/shared';
import {ApiError, callService, isId, notFound, openFile, safeEqual, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Legacy} from '../models/Legacy.js';
import {Person} from '../models/Person.js';
import {VaultFile} from '../models/VaultFile.js';
import {vouched} from '../lib/notices.js';
import {hashToken} from '../lib/checkin.js';
import {contactsOf} from '../lib/contacts.js';
import {logAction} from '../lib/log.js';
import {releasedTo} from '../lib/release.js';

export const publicRoutes = Router();

const token = z.object({token: z.string().min(20).max(80)});

publicRoutes.post('/alive', validate(token), async (req, res) => {
  const now = new Date();
  const plan = await Legacy.findOneAndUpdate(
    {aliveHash: hashToken(req.body.token), stage: {$in: ['active', 'reminding', 'call-nominee', 'nominee-reached']}},
    {$set: {lastSeenAt: now, stage: 'active', reminders: 0}, $unset: {aliveHash: 1, remindedAt: 1}},
  );
  if (!plan) throw notFound('This link has been used or is no longer needed');
  await logAction(plan.userId, 'seen', {target: 'reminder link', by: 'owner'});
  res.json({data: {seen: true}});
});

/** "They are well": a trusted contact's tap, while reminders are unanswered, returns the plan to active. */
publicRoutes.post('/vouch', validate(token), async (req, res) => {
  const person = await Person.findOneAndUpdate(
    {vouchHash: hashToken(req.body.token), role: 'trusted'},
    {$set: {vouchedAt: new Date()}, $unset: {vouchHash: 1}},
  );
  if (!person) throw notFound('This link has been used or is no longer needed');
  const plan = await Legacy.findOneAndUpdate(
    {userId: person.userId, stage: {$in: ['reminding', 'call-nominee']}},
    {$set: {lastSeenAt: new Date(), stage: 'active', reminders: 0}, $unset: {aliveHash: 1, remindedAt: 1}},
  );
  if (plan) {
    await logAction(person.userId, 'seen', {target: `trusted contact ${person.name}`, by: 'trusted'});
    vouched(person.userId, person.name);
  }
  res.json({data: {seen: true}});
});

/**
 * The released plan behind a live release link, and which nominee it is for. Links made before many nominees name
 * the Bharat ID nominee in `release`.
 */
async function releaseOf(raw) {
  const hash = hashToken(raw);
  const plan = await Legacy.findOne({
    $or: [{'releases.tokenHash': hash}, {'release.tokenHash': hash}],
    stage: 'released',
    'release.expiresAt': {$gt: new Date()},
  });
  if (!plan) throw notFound('This link has expired or is not valid');
  const who = plan.releases?.find((r) => r.tokenHash === hash) ?? {
    personId: BHARAT_ID_NOMINEE,
    mobile: plan.release.nomineeMobile,
  };
  return {plan, who};
}

const purposeOf = (plan, who) => `vault-release-${plan._id}-${who.personId}`;
const BRAND = 'Pirento Vault';

publicRoutes.post('/release/:token/code', async (req, res) => {
  const {plan, who} = await releaseOf(req.params.token);
  const sent = await callService(config.authUrl, '/internal/codes/send-to', {
    purpose: purposeOf(plan, who),
    phone: `+91${who.mobile}`,
    brand: BRAND,
  });
  res.json({data: sent});
});

// A short-lived note that lets the nominee's browser fetch the released files after the code was checked.
const FILE_MIN = 30 * 60_000;
const sign = (body) =>
  crypto
    .createHmac('sha256', `${config.key.toString('hex')}:vault-release`)
    .update(body)
    .digest('base64url');
const fileToken = (planId, personId) => {
  const note = {p: String(planId), w: personId, until: Date.now() + FILE_MIN};
  const body = Buffer.from(JSON.stringify(note)).toString('base64url');
  return `${body}.${sign(body)}`;
};
function fileTokenOk(planId, personId, t) {
  const [body, mac] = String(t ?? '').split('.');
  if (!body || !mac || !safeEqual(sign(body), mac)) return false;
  try {
    const {p, w, until} = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p === String(planId) && (w ?? BHARAT_ID_NOMINEE) === personId && until > Date.now();
  } catch {
    return false;
  }
}

publicRoutes.post(
  '/release/:token/open',
  validate(z.object({code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code')})),
  async (req, res) => {
    const {plan, who} = await releaseOf(req.params.token);
    await callService(config.authUrl, '/internal/codes/check', {
      userId: 'nominee',
      purpose: purposeOf(plan, who),
      channel: 'mobile',
      code: req.body.code,
    });
    const [contacts, items] = await Promise.all([
      contactsOf(plan.userId),
      releasedTo(plan.userId, who.personId, plan.skipped ?? []),
    ]);
    const now = new Date();
    await Legacy.updateOne(
      {_id: plan._id, releases: {$elemMatch: {personId: who.personId, openedAt: {$exists: false}}}},
      {$set: {'releases.$.openedAt': now, 'release.openedAt': now}},
    );
    if (!plan.releases?.length && !plan.release.openedAt) {
      await Legacy.updateOne({_id: plan._id}, {$set: {'release.openedAt': now}});
    }
    await logAction(plan.userId, 'release.open', {target: who.name, by: 'nominee'});
    res.set('cache-control', 'no-store').json({
      data: {
        owner: {name: contacts.name, bharatId: contacts.bharatId},
        nominee:
          who.personId === BHARAT_ID_NOMINEE
            ? {name: contacts.nominee.name, relation: contacts.nominee.relation}
            : {name: who.name, relation: who.relation},
        releasedAt: plan.release.at,
        certificate: {number: plan.certificate.number, date: plan.certificate.date},
        ...items,
        fileToken: fileToken(plan._id, who.personId),
      },
    });
  },
);

publicRoutes.get('/release/:token/files/:id', async (req, res) => {
  const {plan, who} = await releaseOf(req.params.token);
  if (!fileTokenOk(plan._id, who.personId, req.query.t)) {
    throw new ApiError(403, 'CODE_NEEDED', 'Check the code again to download');
  }
  // Only a file this nominee received: one released to them, or one a message to them points at.
  const items = await releasedTo(plan.userId, who.personId, plan.skipped ?? []);
  const allowed = isId(req.params.id) && items.files.some((f) => String(f._id) === req.params.id);
  const file = allowed && (await VaultFile.findOne({_id: req.params.id, userId: plan.userId}));
  if (!file) throw notFound('Not found');
  await logAction(plan.userId, 'release.file', {target: file.name, by: 'nominee'});
  res.set({
    'content-type': 'application/octet-stream',
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'cache-control': 'no-store',
  });
  res.send(await openFile(config.key, file));
});
