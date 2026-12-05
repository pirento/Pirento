// Anyone checks a Pirento Black paper by its code: what it is, when it was made, whether it is stamped, who signed
// (names shortened), and the SHA-256 a copy must match. Never the answers or the text.
import {Router} from 'express';
import {BLACK_CODE, maskName} from '@pirento/shared';
import {cached, notFound} from '@pirento/shared/server';
import {Doc} from '../models/Doc.js';

export const publicRoutes = Router();

publicRoutes.get('/verify/:code', async (req, res) => {
  const code = String(req.params.code).toUpperCase();
  if (!BLACK_CODE.test(code)) throw notFound('No Pirento Black paper has this code');
  const data = await cached(`black:verify:${code}`, 60, async () => {
    const d = await Doc.findOne({code, status: {$in: ['signing', 'ready']}}).lean();
    return d
      ? {
          kind: 'document',
          code,
          title: d.title,
          no: d.no,
          status: d.status === 'ready' ? 'valid' : 'waiting for signatures',
          issuedAt: d.readyAt ?? d.paidAt,
          stamped: Boolean(d.stamp?.state),
          stampState: d.stamp?.state ?? null,
          signedBy: (d.signers ?? []).map((s) => ({role: s.role, name: maskName(s.name)})),
          sha256: d.sha256 ?? null,
        }
      : null;
  });
  if (!data) throw notFound('No Pirento Black paper has this code');
  res.json({data});
});
