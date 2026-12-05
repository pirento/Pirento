// Admin → Pirento Black: each document's price and the e-stamps on offer (finance and superadmins, ACCESS.pricing),
// and the documents made, for the team (ACCESS.black): numbers and status only, never the answers.
import {Router} from 'express';
import {z} from 'zod';
import {BLACK_DOCS, STATE_NAMES} from '@pirento/shared';
import {ACCESS, audit, badInput, requireRole, validate} from '@pirento/shared/server';
import {Doc} from '../models/Doc.js';
import {readSettings, saveSettings} from '../models/Settings.js';

export const staffRoutes = Router();
const team = requireRole(...ACCESS.black);
const money = requireRole(...ACCESS.pricing);

staffRoutes.get('/staff/settings', team, async (_req, res) => {
  res.json({data: await readSettings()});
});

const paise = z.number().int().min(100).max(10_000_000);
staffRoutes.put(
  '/staff/settings',
  money,
  validate(
    z.object({
      docPrices: z.record(z.string(), paise.nullable()).optional(),
      stamps: z
        .array(z.object({state: z.string().max(60), value: paise, tag: z.string().trim().min(1).max(80), price: paise}))
        .max(200)
        .optional(),
    }),
  ),
  async (req, res) => {
    const set = {};
    if (req.body.docPrices) {
      const ids = new Set(BLACK_DOCS.map((d) => d.id));
      const bad = Object.keys(req.body.docPrices).find((id) => !ids.has(id));
      if (bad) throw badInput(`No document ${bad}`);
      set.docPrices = Object.fromEntries(Object.entries(req.body.docPrices).filter(([, v]) => v));
    }
    if (req.body.stamps) {
      const states = new Set(STATE_NAMES);
      const bad = req.body.stamps.find((s) => !states.has(s.state));
      if (bad) throw badInput(`${bad.state} is not a state or union territory`);
      // The person pays at least the stamp's face value: Pirento never sells a stamp below its duty.
      if (req.body.stamps.some((s) => s.price < s.value)) throw badInput('A stamp’s price cannot be below its value');
      set.stamps = req.body.stamps;
    }
    const saved = await saveSettings(set);
    audit(req, 'black.settings', 'documents', Object.keys(set).join(', '));
    res.json({data: saved});
  },
);

staffRoutes.get('/staff/docs', team, async (req, res) => {
  const status = ['draft', 'paying', 'signing', 'ready', 'failed'].includes(req.query.status) ? req.query.status : null;
  const docs = await Doc.find(status ? {status} : {status: {$ne: 'draft'}}, {
    no: 1,
    title: 1,
    status: 1,
    code: 1,
    stamp: 1,
    price: 1,
    reason: 1,
    paidAt: 1,
    readyAt: 1,
    createdAt: 1,
  })
    .sort({createdAt: -1})
    .limit(200)
    .lean();
  const counts = await Doc.aggregate([{$group: {_id: '$status', n: {$sum: 1}}}]);
  res.json({data: {docs, counts: Object.fromEntries(counts.map((c) => [c._id, c.n]))}});
});
