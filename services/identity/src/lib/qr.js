// The signed Bharat ID QR: a short token anyone can check offline with Pirento's public key (Ed25519), so a
// business app or a guard's phone can trust the card without the internet. It carries only what the public verify
// page shows (the number, a public name, the state, when it was issued) and when the token was made.
// Production sets BHARAT_ID_QR_KEY (a base64 32-byte seed); elsewhere the seed comes from the JWT secret.
import crypto from 'node:crypto';
import {env, isProduction, jwtSecret} from '@pirento/shared/server';

const PREFIX = 'BID1';
const b64u = (buf) => Buffer.from(buf).toString('base64url');

function seed() {
  const given = env('BHARAT_ID_QR_KEY', '');
  if (given) return Buffer.from(given, 'base64');
  if (isProduction()) throw new Error('BHARAT_ID_QR_KEY is not set');
  return crypto.createHash('sha256').update(`${jwtSecret()}:bharat-id-qr`).digest();
}

let keys;
function keyPair() {
  if (keys) return keys;
  // Ed25519 from a raw 32-byte seed: wrap it in the fixed PKCS#8 header Node expects.
  const der = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed()]);
  const privateKey = crypto.createPrivateKey({key: der, format: 'der', type: 'pkcs8'});
  keys = {privateKey, publicKey: crypto.createPublicKey(privateKey)};
  return keys;
}

/** The public key as a JWK, for anyone to check tokens with. */
export const qrPublicKey = () => keyPair().publicKey.export({format: 'jwk'});

/** BID1.<payload>.<signature> for an issued ID. */
export function qrToken({bharatId, name, state, issuedAt}, now = new Date()) {
  const payload = b64u(
    JSON.stringify({b: bharatId, n: name, s: state ?? '', i: issuedAt?.toISOString?.().slice(0, 10) ?? '', t: +now}),
  );
  const sig = crypto.sign(null, Buffer.from(`${PREFIX}.${payload}`), keyPair().privateKey);
  return `${PREFIX}.${payload}.${b64u(sig)}`;
}

/** The payload when the token is Pirento's and untouched, else null. */
export function readQr(token) {
  const [prefix, payload, sig] = String(token ?? '').split('.');
  if (prefix !== PREFIX || !payload || !sig) return null;
  const ok = crypto.verify(
    null,
    Buffer.from(`${prefix}.${payload}`),
    keyPair().publicKey,
    Buffer.from(sig, 'base64url'),
  );
  if (!ok) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString());
  } catch {
    return null;
  }
}
