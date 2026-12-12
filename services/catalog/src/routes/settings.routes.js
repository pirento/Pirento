// The banner and paused checkouts: read by everyone, changed by a superadmin.
import {Router} from 'express';
import {z} from 'zod';
import {LAUNCH_TICKS, PRODUCTS, ROLLOUT_IDS, ROLLOUT_MODES, SWITCH_IDS} from '@pirento/shared';
import {
  ACCESS,
  audit,
  badInput,
  notFound,
  requireAuth,
  requireInternal,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {Settings, readSettings} from '../models/Settings.js';

export const settingsRoutes = Router();

// Rollouts are public: the browser decides what to show from them, and they hold no secret.
const publicView = ({banner, paused, rollouts, officer}) => ({
  banner,
  paused,
  rollouts: rollouts ?? [],
  officer: officer?.name ? officer : null,
});

settingsRoutes.get('/settings', async (_req, res) => res.json({data: publicView(await readSettings())}));

/** For the orders service (paused checkouts) and every service with a kill switch (`isStopped`). */
settingsRoutes.post('/internal/settings', requireInternal, async (_req, res) => {
  const s = await readSettings();
  res.json({data: {...publicView(s), stopped: s.stopped ?? []}});
});

const superOnly = [requireAuth, requireRole(...ACCESS.accounts)];
settingsRoutes.get('/staff/switches', ...superOnly, async (_req, res) =>
  res.json({data: {stopped: (await readSettings()).stopped ?? []}}),
);

/** Stops or restarts money flows at once; every change is audited. */
settingsRoutes.put(
  '/staff/switches',
  ...superOnly,
  validate(z.object({stopped: z.array(z.enum(SWITCH_IDS)).max(SWITCH_IDS.length)})),
  async (req, res) => {
    const stopped = [...new Set(req.body.stopped)];
    const doc = await Settings.findByIdAndUpdate('site', {stopped}, {upsert: true, new: true}).lean();
    audit(req, 'settings.switches', 'site', `stopped: ${doc.stopped.join(', ') || 'none'}`);
    res.json({data: {stopped: doc.stopped}});
  },
);

/** Opens or narrows features step by step; every change is audited. */
settingsRoutes.put(
  '/staff/rollouts',
  ...superOnly,
  validate(
    z.object({
      rollouts: z
        .array(
          z.object({
            id: z.enum(ROLLOUT_IDS),
            mode: z.enum(ROLLOUT_MODES),
            percent: z.number().int().min(0).max(100).default(0),
          }),
        )
        .max(ROLLOUT_IDS.length),
    }),
  ),
  async (req, res) => {
    const rollouts = [...new Map(req.body.rollouts.map((r) => [r.id, r])).values()].filter((r) => r.mode !== 'all');
    const doc = await Settings.findByIdAndUpdate('site', {rollouts}, {upsert: true, new: true}).lean();
    const said = doc.rollouts.map((r) => `${r.id} ${r.mode === 'some' ? `${r.percent}%` : r.mode}`).join(', ');
    audit(req, 'settings.rollouts', 'site', said || 'all open');
    res.json({data: {rollouts: doc.rollouts}});
  },
);

/** The grievance officer named on /grievance; audited. */
settingsRoutes.put(
  '/staff/officer',
  ...superOnly,
  validate(
    z.object({
      name: z.string().trim().min(2).max(100),
      title: z.string().trim().max(100).default(''),
      email: z.email().max(200),
      phone: z.string().trim().max(20).default(''),
    }),
  ),
  async (req, res) => {
    const doc = await Settings.findByIdAndUpdate('site', {officer: req.body}, {upsert: true, new: true}).lean();
    audit(req, 'settings.officer', 'site', doc.officer.name);
    res.json({data: {officer: doc.officer}});
  },
);

const launchOnly = [requireAuth, requireRole(...ACCESS.system)];
settingsRoutes.get('/staff/launch', ...launchOnly, async (_req, res) =>
  res.json({data: {ticks: (await Settings.findById('site', {launch: 1}).lean())?.launch ?? []}}),
);

/** Ticks a sign-off with what was received, or takes the tick back; each change is audited. */
settingsRoutes.put(
  '/staff/launch/:id',
  ...launchOnly,
  validate(z.object({done: z.boolean(), note: z.string().trim().max(300).default('')})),
  async (req, res) => {
    const {id} = req.params;
    if (!LAUNCH_TICKS.includes(id)) throw notFound('No such check');
    if (req.body.done && req.body.note.length < 3) throw badInput('Say what was received, e.g. the lawyer’s letter');
    // Pull first, then push, so a tick is never there twice.
    await Settings.updateOne({_id: 'site'}, {$pull: {launch: {id}}}, {upsert: true});
    if (req.body.done) {
      await Settings.updateOne(
        {_id: 'site'},
        {$push: {launch: {id, by: req.user.email ?? req.user.sub, at: new Date(), note: req.body.note}}},
      );
    }
    audit(req, req.body.done ? 'launch.tick' : 'launch.untick', id, req.body.note);
    res.json({data: {ticks: (await Settings.findById('site', {launch: 1}).lean())?.launch ?? []}});
  },
);

settingsRoutes.patch(
  '/staff/settings',
  requireAuth,
  requireRole(...ACCESS.accounts),
  validate(
    z.object({
      banner: z.object({
        on: z.boolean(),
        text: z.string().trim().max(160),
        // Internal paths only, so the banner can never send people off-site.
        link: z.union([z.literal(''), z.string().regex(/^\/[a-z0-9/_-]*$/i, 'Use a path on this site, like /legal')]),
      }),
      paused: z.array(z.enum(PRODUCTS.map((p) => p.slug))).max(PRODUCTS.length),
    }),
  ),
  async (req, res) => {
    if (req.body.banner.on && !req.body.banner.text) req.body.banner.on = false;
    const doc = await Settings.findByIdAndUpdate('site', req.body, {upsert: true, new: true}).lean();
    audit(
      req,
      'settings.update',
      'site',
      `banner ${doc.banner.on ? 'on' : 'off'} · paused: ${doc.paused.join(', ') || 'none'}`,
    );
    res.json({data: publicView(doc)});
  },
);
