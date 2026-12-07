// Pirento Pass: a Pirento AI plan and a Pirento Vault plan for one price, paid from the wallet (ref pass-…, a
// WALLET_SALES entry, so it is invoiced). The purchase is saved first, the money taken once by its ref, then each
// plan given once by the same ref; a plan the AI or Vault could not take is given again on the next /pass/me.
import {Router} from 'express';
import {z} from 'zod';
import {
  ACCESS,
  ApiError,
  audit,
  callService,
  indiaDay,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {Pass, PassBuy} from '../models/Pass.js';

export const passRoutes = Router();

const PARTS = [
  {key: 'ai', url: () => config.aiUrl},
  {key: 'vault', url: () => config.vaultUrl},
];

const grant = (key, url, body) => callService(url, '/internal/plans/grant', body, {timeoutMs: 5000});

/** Gives each plan of a paid purchase that is not given yet; one that fails waits for the next call. */
async function finish(buy) {
  for (const {key, url} of PARTS) {
    if (!buy[key]?.planId || buy[key].given) continue;
    try {
      await grant(key, url(), {userId: buy.userId, planId: buy[key].planId, months: buy.months, ref: buy.ref});
      await PassBuy.updateOne({_id: buy._id}, {$set: {[`${key}.given`]: true}});
    } catch (err) {
      console.error(`pass ${buy.ref}: ${key} plan not given yet`, err.message);
    }
  }
}

const offer = (p) => ({_id: p._id, name: p.name, price: p.price, months: p.months, ai: p.ai, vault: p.vault});

passRoutes.get('/passes', async (_req, res) => {
  res.json({data: (await Pass.find({active: true}).sort({price: 1}).lean()).map(offer)});
});

passRoutes.get('/pass/me', requireAuth, async (req, res) => {
  const open = await PassBuy.find({
    userId: req.user.sub,
    paid: true,
    $or: [{'ai.given': false}, {'vault.given': false}],
  });
  for (const buy of open) await finish(buy);
  res.json({data: await PassBuy.find({userId: req.user.sub, paid: true}).sort({createdAt: -1}).limit(20).lean()});
});

passRoutes.post('/pass/:id/buy', requireAuth, async (req, res) => {
  const pass = await Pass.findOne({_id: req.params.id, active: true})
    .lean()
    .catch(() => null);
  if (!pass) throw notFound('This pass is not on offer');
  const userId = req.user.sub;
  const ref = `pass-${userId}-${pass._id}-${indiaDay()}`;
  // Vault opens only with an issued Bharat ID, so a pass with a Vault plan waits for one.
  if (pass.vault?.planId) {
    const {issued} = await callService(config.identityUrl, '/internal/issued', {userId});
    if (!issued) throw new ApiError(403, 'NEEDS_BHARAT_ID', 'Get your Bharat ID first: the Vault plan opens with it.');
  }
  // Ask both first, so a person with another plan running is told before any money moves.
  for (const {key, url} of PARTS) {
    if (!pass[key]?.planId) continue;
    await grant(key, url(), {userId, planId: pass[key].planId, months: pass.months, ref, dry: true}).catch((err) => {
      throw new ApiError(err.status ?? 409, err.code ?? 'PLAN_RUNNING', err.message);
    });
  }
  await PassBuy.updateOne(
    {ref},
    {
      $setOnInsert: {
        userId,
        passId: String(pass._id),
        name: pass.name,
        months: pass.months,
        amount: pass.price,
        // A part the pass does not have counts as given, so /pass/me never retries it.
        ai: {planId: pass.ai?.planId, given: !pass.ai?.planId},
        vault: {planId: pass.vault?.planId, given: !pass.vault?.planId},
      },
    },
    {upsert: true},
  );
  await callService(config.walletUrl, '/internal/debit', {
    userId,
    amount: pass.price,
    ref,
    note: `Pirento Pass · ${pass.name}, ${pass.months} month${pass.months === 1 ? '' : 's'}`.slice(0, 140),
  });
  const buy = await PassBuy.findOneAndUpdate({ref}, {$set: {paid: true}}, {new: true});
  await finish(buy);
  res.json({data: await PassBuy.findById(buy._id).lean()});
});

// ── Superadmin: make, change and retire passes ──

const staff = Router();
staff.use(requireAuth, requireRole(...ACCESS.catalog));
passRoutes.use('/staff/passes', staff);

const passBody = z.object({
  name: z.string().trim().min(2).max(40),
  price: z.number().int().min(100), // paise
  months: z.number().int().min(1).max(24),
  aiPlanId: z.string().max(40).default(''),
  vaultPlanId: z.string().max(40).default(''),
  active: z.boolean().default(true),
});

/** Asks each service for the plan's name (a dry grant for nobody), so the pass shows what it gives; a wrong id is refused. */
async function plansOf(body) {
  if (!body.aiPlanId && !body.vaultPlanId) throw new ApiError(400, 'BAD_INPUT', 'Choose at least one plan');
  const out = {};
  for (const {key, url} of PARTS) {
    const planId = body[`${key}PlanId`];
    if (!planId) continue;
    const plan = await grant(key, url(), {userId: 'pass-check', planId, months: 1, ref: 'pass-check', dry: true}).catch(
      () => null,
    );
    if (!plan)
      throw new ApiError(400, 'BAD_INPUT', `That ${key === 'ai' ? 'Pirento AI' : 'Vault'} plan is not on offer`);
    out[key] = {planId, name: plan.name};
  }
  return out;
}

staff.get('/', async (_req, res) => {
  res.json({data: await Pass.find().sort({createdAt: -1}).lean()});
});

staff.post('/', validate(passBody), async (req, res) => {
  const {name, price, months, active} = req.body;
  const pass = await Pass.create({name, price, months, active, ...(await plansOf(req.body))});
  audit(req, 'pass.create', String(pass._id), `${name} · ₹${price / 100}`);
  res.status(201).json({data: pass});
});

staff.put('/:id', validate(passBody), async (req, res) => {
  const {name, price, months, active} = req.body;
  const plans = await plansOf(req.body);
  const pass = await Pass.findByIdAndUpdate(
    req.params.id,
    {$set: {name, price, months, active, ai: plans.ai ?? null, vault: plans.vault ?? null}},
    {new: true},
  )
    .lean()
    .catch(() => null);
  if (!pass) throw notFound('Pass not found');
  audit(req, 'pass.update', String(pass._id), `${name} · ₹${price / 100}${active ? '' : ' · retired'}`);
  res.json({data: pass});
});
