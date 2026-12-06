// AES-256-GCM with a random 12-byte IV per item. GCM's tag makes any change to
// the stored bytes fail on decrypt instead of returning garbage.
import crypto from 'node:crypto';

export const keyFrom = (secret) => crypto.createHash('sha256').update(secret).digest();

export function encrypt(key, plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return {iv, tag: cipher.getAuthTag(), data};
}

// A lean Mongo read gives BSON Binary, not a Buffer.
const bytes = (x) => (x?._bsontype === 'Binary' ? Buffer.from(x.buffer.subarray(0, x.position)) : Buffer.from(x));

export function decrypt(key, {iv, tag, data}) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, bytes(iv));
  decipher.setAuthTag(bytes(tag));
  return Buffer.concat([decipher.update(bytes(data)), decipher.final()]);
}

/** A short hash of a browser's user agent: enough to tell a new browser from a known one, nothing to track with. */
export const deviceHash = (userAgent = '') =>
  crypto.createHash('sha256').update(String(userAgent)).digest('hex').slice(0, 16);
