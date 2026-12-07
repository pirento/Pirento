// A person's data download: each service hands auth copies of their own records, without sealed bytes, hashes or keys.
import {z} from 'zod';
import {validate} from './validate.js';

// Field names never sent out, whatever the model: encryption parts, file keys, hashes, tokens.
const SECRET = /^(iv|tag|data|blobKey|hash|passwordHash|pinHash|keyHash|secret|token|tokenHash|sealed|ip|__v)$/i;

/** Copies a record for the download: ObjectIds as strings, dates kept, bytes and secret fields left out. */
export function scrub(value) {
  if (value == null || typeof value !== 'object') return value;
  if (value instanceof Date) return value;
  if (Buffer.isBuffer(value) || value._bsontype === 'Binary') return undefined;
  if (value._bsontype === 'ObjectId') return String(value);
  if (Array.isArray(value)) return value.map(scrub).filter((v) => v !== undefined);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (SECRET.test(k)) continue;
    const s = scrub(v);
    if (s !== undefined) out[k] = s;
  }
  return out;
}

/**
 * Adds POST /internal/export {userId} to a service's internal router: `sets(userId)` names each collection's query
 * (or a promise of rows). The router is already behind requireInternal.
 */
export function exportRoute(router, sets) {
  router.post('/internal/export', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
    const entries = Object.entries(sets(req.body.userId));
    const rows = await Promise.all(entries.map(([, q]) => (typeof q?.lean === 'function' ? q.limit(5000).lean() : q)));
    res.json({data: Object.fromEntries(entries.map(([k], i) => [k, scrub(rows[i])]))});
  });
}
