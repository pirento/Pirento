// The audit trail's writer and checker: each row carries a number in order and the hash of the row before it, so
// a row changed or taken out later breaks the chain at that point (checkAudit finds where).
import crypto from 'node:crypto';
import {AuditLog} from '../models/AuditLog.js';

const hashOf = (r) =>
  crypto
    .createHash('sha256')
    .update(
      [
        r.seq,
        r.prev ?? '',
        new Date(r.createdAt).toISOString(),
        r.actorId,
        r.actorEmail,
        r.action,
        r.target,
        r.detail ?? '',
      ].join('|'),
    )
    .digest('hex');

/** Adds one row at the end of the chain. Two writers at once: the unique `seq` lets one in, the other tries again. */
export async function writeAudit({actorId, actorEmail, action, target, detail = ''}) {
  for (let tries = 0; tries < 8; tries++) {
    const last = await AuditLog.findOne({seq: {$exists: true}}, {seq: 1, hash: 1})
      .sort({seq: -1})
      .lean();
    const row = {actorId, actorEmail, action, target: String(target), detail, seq: (last?.seq ?? 0) + 1};
    row.prev = last?.hash;
    row.createdAt = new Date();
    row.hash = hashOf(row);
    try {
      return await AuditLog.create(row);
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new Error('audit chain busy');
}

/**
 * Walks the chain in order. Returns how many rows were checked and the number of the first row that does not
 * match (changed, or one before it removed), or null when it holds.
 */
export async function checkAudit() {
  // shortcut: reads every row in one pass, fine to a few million rows; check from a saved point beyond that.
  let prev;
  let expect = 1;
  let checked = 0;
  for await (const r of AuditLog.find({seq: {$exists: true}})
    .sort({seq: 1})
    .lean()
    .cursor()) {
    if (r.seq !== expect || (r.prev ?? undefined) !== prev || hashOf(r) !== r.hash) return {checked, brokenAt: r.seq};
    prev = r.hash;
    expect++;
    checked++;
  }
  return {checked, brokenAt: null};
}

const cell = (v) => {
  // A leading = + - @ would run as a formula in a spreadsheet.
  const s = String(v ?? '').replace(/^([=+\-@])/, "'$1");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Rows as CSV for the audit export. */
export const auditCsv = (rows) =>
  [
    ['No', 'When', 'Who', 'Action', 'On', 'Detail', 'Hash'],
    ...rows.map((r) => [
      r.seq ?? '',
      new Date(r.createdAt).toISOString(),
      r.actorEmail,
      r.action,
      r.target,
      r.detail,
      r.hash ?? '',
    ]),
  ]
    .map((l) => l.map(cell).join(','))
    .join('\n');
