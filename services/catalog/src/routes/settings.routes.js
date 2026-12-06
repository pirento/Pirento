// The banner and paused checkouts: read by everyone, changed by a superadmin.
import {Router} from 'express';
import {z} from 'zod';
import {PRODUCTS, SWITCH_IDS} from '@pirento/shared';
import {ACCESS, audit, requireAuth, requireInternal, requireRole, validate} from '@pirento/shared/server';
import {Settings, readSettings} from '../models/Settings.js';

export const settingsRoutes = Router();

const publicView = ({banner, paused}) => ({banner, paused});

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
