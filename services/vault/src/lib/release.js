// What a nominee receives: the owner's name and, opened from their seals, only the records, passwords and files the
// owner set to go to them (with their share of each), and the messages left for them. An item with no split goes to
// the Bharat ID nominee. A nominee the team could not reach (or who has died) is "skipped", and their items go to
// whichever nominee the owner named as their backup. Files are listed; each is fetched on its own.
import {BHARAT_ID_NOMINEE} from '@pirento/shared';
import {decrypt} from '@pirento/shared/server';
import {config} from '../config.js';
import {Credential} from '../models/Credential.js';
import {Person} from '../models/Person.js';
import {Record} from '../models/Record.js';
import {VaultFile, WITHOUT_BYTES} from '../models/VaultFile.js';
import {VaultMessage} from '../models/VaultMessage.js';

/** The nominee ids whose items `recipient` receives: their own, and a skipped nominee's they stand in for. */
export function idsFor(recipient, skipped = [], people = []) {
  const me = people.find((p) => String(p._id) === recipient);
  return me?.backupFor && skipped.includes(me.backupFor) ? [recipient, me.backupFor] : [recipient];
}

/** The share of an item `ids` receive: the sum of their parts of its split, or all of it when there is none. */
export function shareOf(item, ids) {
  if (!item.to?.length) return ids.includes(BHARAT_ID_NOMINEE) ? 100 : 0;
  return item.to.filter((t) => ids.includes(t.id)).reduce((n, t) => n + t.share, 0);
}

const forIds = (userId, ids) => ({
  userId,
  release: true,
  $or: [{'to.id': {$in: ids}}, ...(ids.includes(BHARAT_ID_NOMINEE) ? [{to: {$exists: false}}, {to: {$size: 0}}] : [])],
});

export async function releasedTo(userId, recipient = BHARAT_ID_NOMINEE, skipped = []) {
  const people = await Person.find({userId, role: 'nominee'}, {backupFor: 1}).lean();
  const ids = idsFor(recipient, skipped, people);
  const q = forIds(userId, ids);
  const [records, credentials, files, messages] = await Promise.all([
    Record.find(q).sort({kind: 1, title: 1}),
    Credential.find(q).sort({label: 1}),
    VaultFile.find(q, WITHOUT_BYTES).sort({name: 1}).lean(),
    VaultMessage.find({userId, to: {$in: [...ids, 'all']}}).sort({createdAt: 1}),
  ]);
  // A file a message points at goes with the message, even if it is not marked to be released.
  const extra = messages.map((m) => m.fileId).filter((id) => id && !files.some((f) => String(f._id) === id));
  const attached = extra.length ? await VaultFile.find({userId, _id: {$in: extra}}, WITHOUT_BYTES).lean() : [];
  return {
    records: records.map((r) => ({
      _id: r._id,
      kind: r.kind,
      title: r.title,
      share: shareOf(r, ids),
      fields: JSON.parse(decrypt(config.key, r.fields).toString()),
    })),
    credentials: credentials.map((c) => ({
      _id: c._id,
      label: c.label,
      username: c.username,
      password: decrypt(config.key, c.secret).toString(),
    })),
    files: [...files, ...attached].map(({_id, name, size, type, label}) => ({_id, name, size, type, label})),
    messages: messages.map((m) => ({
      _id: m._id,
      title: m.title,
      body: decrypt(config.key, m.body).toString(),
      fileId: m.fileId,
    })),
  };
}

/** Whether anything at all goes to `recipient`. */
export const hasAny = (items) =>
  items.records.length + items.credentials.length + items.files.length + items.messages.length > 0;
