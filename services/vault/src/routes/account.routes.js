// The vault owner's own settings: the emergency kit (a printable page for the family, with what is kept where and
// who to call, never a number or a password), the browsers that unlocked the vault and "lock everywhere", and the
// paid Vault plans bought from the wallet.
import {Router} from 'express';
import {vaultKind} from '@pirento/shared';
import {ApiError, callService, linesPdf, notFound} from '@pirento/shared/server';
import {config} from '../config.js';
import {Person} from '../models/Person.js';
import {Record} from '../models/Record.js';
import {VaultDevice} from '../models/VaultDevice.js';
import {VaultFile} from '../models/VaultFile.js';
import {VaultPlan} from '../models/VaultPlan.js';
import {VaultUsage} from '../models/VaultUsage.js';
import {contactsOf} from '../lib/contacts.js';
import {limitsOf, runningPlan} from '../lib/limits.js';
import {logAction} from '../lib/log.js';
import {planBought} from '../lib/notices.js';
import {lockEverywhere, requireFresh, requireUnlock} from '../lib/unlock.js';
import {openFields} from './record.routes.js';

export const accountRoutes = Router();

// Fields safe to print: who holds it, never an account number, a password or an amount.
const WHERE = ['bank', 'branch', 'provider', 'fund', 'broker', 'insurer', 'tpa', 'office', 'original', 'executor'];

/**
 * From Pirento: every certificate and paper the person has in the other products, in one list with links. Only
 * titles, numbers and links come here; the files stay where they are, so no unlock is asked. A product that does
 * not answer is left out.
 */
accountRoutes.get('/papers', async (req, res) => {
  const ask = (url) => callService(url, '/internal/papers', {userId: req.user.sub}, {timeoutMs: 4000}).catch(() => null);
  const parts = await Promise.all([config.ordersUrl, config.learningUrl, config.blackUrl].map(ask));
  const papers = parts
    .flatMap((p) => p ?? [])
    .sort((a, b) => new Date(b.at ?? 0) - new Date(a.at ?? 0));
  res.json({data: {papers, missing: parts.filter((p) => !p).length}});
});

/** The emergency kit as a one-page PDF. */
accountRoutes.get('/kit', requireUnlock, async (req, res) => {
  const userId = req.user.sub;
  const [contacts, people, records, files] = await Promise.all([
    contactsOf(userId),
    Person.find({userId}).lean(),
    Record.find({userId}).sort({kind: 1, title: 1}),
    VaultFile.find({userId}, {label: 1, name: 1}).lean(),
  ]);
  const lines = [
    'EMERGENCY KIT',
    `For the family of ${contacts.name}. Printed from Pirento Vault on ${new Date().toISOString().slice(0, 10)}.`,
    'It lists what is kept where. It holds no account numbers or passwords.',
    '',
    'WHO TO CONTACT',
    `Bharat ID nominee: ${contacts.nominee.name || 'not set'}${contacts.nominee.relation ? ` (${contacts.nominee.relation})` : ''}`,
    ...people.map((p) => `${p.role === 'trusted' ? 'Trusted contact' : 'Nominee'}: ${p.name} (${p.relation})`),
    `Emergency contact: ${contacts.emergency.name || 'not set'}`,
    '',
    'WHAT IS KEPT WHERE',
    ...records.map((r) => {
      const f = openFields(r);
      const where = WHERE.map((k) => f[k])
        .filter(Boolean)
        .join(', ');
      return `${vaultKind(r.kind)?.label ?? r.kind}: ${r.title}${where ? ` - ${where}` : ''}`;
    }),
    ...(files.length ? ['', `DOCUMENTS IN THE VAULT: ${files.map((f) => f.label || f.name).join(', ')}`] : []),
    '',
    'IF SOMETHING HAPPENS',
    'Tell Pirento support. After the team checks the death certificate, each nominee gets a link on their mobile to',
    'what was left for them. Keep this page with the will and other papers.',
  ];
  await logAction(userId, 'kit.print', {pin: true});
  res.set({
    'content-type': 'application/pdf',
    'content-disposition': 'attachment; filename="pirento-vault-emergency-kit.pdf"',
    'cache-control': 'no-store',
  });
  res.send(linesPdf(lines));
});

/** Browsers that unlocked the vault (a hash only, never the agent or IP), newest first. */
accountRoutes.get('/devices', async (req, res) => {
  const devices = await VaultDevice.find({userId: req.user.sub}, {hash: 1, createdAt: 1}).sort({createdAt: -1}).lean();
  res.json({data: devices.map((d) => ({_id: d._id, first: d.createdAt, short: d.hash.slice(0, 6)}))});
});

/** Ends every unlock in every browser; the next action asks for the PIN again. */
accountRoutes.post('/lock-all', requireFresh, async (req, res) => {
  await lockEverywhere(req.user.sub);
  await VaultDevice.deleteMany({userId: req.user.sub});
  await logAction(req.user.sub, 'lock.all', {pin: true});
  res.json({data: {locked: true}});
});

// ── Vault plans ──

accountRoutes.get('/plans', async (req, res) => {
  const [plans, limits] = await Promise.all([
    VaultPlan.find({active: true}).sort({price: 1}).lean(),
    limitsOf(req.user.sub),
  ]);
  res.json({data: {plans, limits}});
});

/** Buys a plan from the wallet. The ref is per person, plan and day, so a retry is charged and applied once. */
accountRoutes.post('/plans/:id/buy', requireFresh, async (req, res) => {
  const userId = req.user.sub;
  const {plan, usage} = await planFor(userId, req.params.id);
  const ref = `vault-plan-${userId}-${plan._id}-${new Date().toISOString().slice(0, 10)}`;
  if (usage?.lastPurchase !== ref) {
    await callService(config.walletUrl, '/internal/debit', {
      userId,
      amount: plan.price,
      ref,
      note: `Pirento Vault · ${plan.name} plan, ${plan.months} month${plan.months === 1 ? '' : 's'}`.slice(0, 140),
    });
    await applyPlan(userId, plan, ref, plan.months);
  }
  res.json({data: await limitsOf(userId)});
});

/** The plan on offer and the person's usage, refused when another plan is running. */
export async function planFor(userId, planId) {
  const plan = await VaultPlan.findOne({_id: planId, active: true})
    .lean()
    .catch(() => null);
  if (!plan) throw notFound('This plan is not on offer');
  const usage = await VaultUsage.findOne({userId}).lean();
  const running = runningPlan(usage);
  if (running && running.id !== String(plan._id)) {
    throw new ApiError(409, 'PLAN_RUNNING', `Your ${running.name} plan runs until it ends; buy another after that.`);
  }
  return {plan, usage};
}

/** Applies a paid plan for `months` once per ref (a purchase here, or a Pirento Pass); the same plan adds on. */
export async function applyPlan(userId, plan, ref, months) {
  const usage = await VaultUsage.findOne({userId}).lean();
  if (usage?.lastPurchase === ref) return;
  const running = runningPlan(usage);
  const from = running ? new Date(running.until) : new Date();
  const until = new Date(from);
  until.setMonth(until.getMonth() + months);
  const set = {
    plan: {
      id: String(plan._id),
      name: plan.name,
      until,
      storageMb: plan.storageMb,
      nominees: plan.nominees,
      family: plan.family,
    },
    lastPurchase: ref,
  };
  const done = await VaultUsage.updateOne(
    {userId, lastPurchase: {$ne: ref}},
    {$set: set, $setOnInsert: {used: 0}},
    {upsert: true},
  ).catch((err) => {
    if (err.code !== 11000) throw err;
  });
  if (done?.modifiedCount || done?.upsertedCount) {
    await logAction(userId, 'plan.buy', {target: plan.name, pin: true});
    planBought(userId, set.plan);
  }
}
