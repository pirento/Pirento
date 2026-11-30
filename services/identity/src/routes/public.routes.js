// Anyone can check a Bharat ID. A mistyped number fails its checksum here,
// before it costs a database lookup.
import {Router} from 'express';
import {isBharatId} from '@pirento/shared';
import {z} from 'zod';
import {ApiError, notFound, validate} from '@pirento/shared/server';
import {Identity} from '../models/Identity.js';
import {publicName} from '../lib/publicName.js';
import {qrPublicKey, readQr} from '../lib/qr.js';

export const publicRoutes = Router();

publicRoutes.get('/verify/:bid', async (req, res) => {
  if (!isBharatId(req.params.bid)) throw new ApiError(400, 'INVALID_ID', 'That is not a valid Bharat ID');
  const doc = await Identity.findOne({bharatId: req.params.bid, status: {$in: ['approved', 'suspended', 'frozen']}});
  if (!doc) throw notFound('No Bharat ID with this number');
  // A suspended or frozen ID is named as such, so whoever checks it does not trust it; no details leave.
  if (doc.status === 'suspended') throw new ApiError(410, 'SUSPENDED', 'This Bharat ID is suspended');
  if (doc.status === 'frozen') throw new ApiError(410, 'FROZEN', 'This Bharat ID is frozen by its holder');
  res.json({data: {bharatId: doc.bharatId, name: publicName(doc.fullName), state: doc.state, issuedAt: doc.issuedAt}});
});

/** Pirento's public key for the signed card QR (lib/qr.js), so apps can check a card offline. */
publicRoutes.get('/qr-key', (_req, res) => {
  res.set('cache-control', 'public, max-age=86400').json({data: {alg: 'Ed25519', key: qrPublicKey()}});
});

/** Online check of a scanned card QR: the signature, and whether the ID is still live today. */
publicRoutes.post('/verify/qr', validate(z.object({token: z.string().max(1000)})), async (req, res) => {
  const read = readQr(req.body.token);
  if (!read) throw new ApiError(400, 'BAD_QR', 'This QR was not made by Pirento, or it was changed');
  const doc = await Identity.findOne({bharatId: read.b}, {status: 1}).lean();
  res.json({
    data: {
      bharatId: read.b,
      name: read.n,
      state: read.s,
      issuedAt: read.i,
      madeAt: new Date(read.t),
      status: doc?.status === 'approved' ? 'live' : (doc?.status ?? 'unknown'),
    },
  });
});
