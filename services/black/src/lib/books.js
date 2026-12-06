// Pirento Black books: reading uploaded files (a CSV statement here, anything else by Pirento AI), what is still
// open on each invoice and bill, matching statement lines to them, and a client's statement of account.
import {BOOKS, parseStatementCsv, statementDate, suggestMatches} from '@pirento/shared';
import {ApiError, indiaDay} from '@pirento/shared/server';
import {Invoice} from '../models/Invoice.js';
import {giveBack, takeQuota} from '../models/Quota.js';
import {Txn} from '../models/Txn.js';
import {Upload} from '../models/Upload.js';
import {askAi} from './ai.js';

const paise = (rupees) => (Number.isFinite(rupees) ? Math.round(rupees * 100) : undefined);

/** Reads one upload's bytes into its bill or its statement lines; a failure is kept on the upload with why. */
export async function readUpload(upload, bytes) {
  try {
    if (upload.kind === 'statement' && /csv|text/.test(upload.type)) {
      const {lines, error} = parseStatementCsv(bytes.toString('utf8'));
      if (error) throw new ApiError(400, 'BAD_CSV', error);
      await saveLines(upload, lines);
    } else {
      const key = `read:${upload.userId}:${indiaDay()}`;
      if (!(await takeQuota(key, BOOKS.readsPerDay)))
        throw new ApiError(429, 'READS_USED', `Pirento AI reads up to ${BOOKS.readsPerDay} files a day. Try tomorrow.`);
      const attachments = [
        {
          type: upload.type === 'application/pdf' ? 'document' : 'image',
          source: {type: 'base64', media_type: upload.type, data: bytes.toString('base64')},
        },
      ];
      let out;
      try {
        out =
          upload.kind === 'statement'
            ? await askAi('blackReadStatement', {}, attachments)
            : await askAi('blackReadBill', {side: upload.kind}, attachments);
      } catch (err) {
        await giveBack(key);
        throw err;
      }
      if (upload.kind === 'statement') {
        // shortcut: a long PDF statement can run past one answer; a CSV from the bank has no such limit.
        const lines = (out.lines ?? [])
          .map((l) => ({
            date: statementDate(l.date),
            narration: String(l.narration).slice(0, 300),
            ref: String(l.ref ?? '').slice(0, 60),
            amount: paise(l.amount),
          }))
          .filter((l) => l.date && l.amount);
        if (!lines.length) throw new ApiError(422, 'NOTHING_READ', 'No transactions could be read from this file');
        upload.bank = String(out.bank ?? '').slice(0, 80);
        await saveLines(upload, lines);
      } else {
        upload.bill = {
          party: out.party?.slice(0, 160),
          gstin: out.gstin?.toUpperCase().slice(0, 15),
          number: out.number?.slice(0, 40),
          date: statementDate(out.date) ?? undefined,
          ...Object.fromEntries(['taxable', 'cgst', 'sgst', 'igst', 'total'].map((k) => [k, paise(out[k])])),
        };
      }
    }
    upload.status = 'read';
    upload.reason = undefined;
  } catch (err) {
    upload.status = 'failed';
    upload.reason = err.message;
  }
  return upload.save();
}

async function saveLines(upload, lines) {
  await Txn.deleteMany({uploadId: String(upload._id)});
  await Txn.insertMany(lines.map((l) => ({...l, userId: upload.userId, uploadId: String(upload._id)})));
}

/** Money matched to each invoice or upload so far, by its id. */
async function matchedSums(userId) {
  const rows = await Txn.aggregate([
    {$match: {userId, 'match.id': {$exists: true}}},
    {$group: {_id: '$match.id', sum: {$sum: {$abs: '$amount'}}}},
  ]);
  return new Map(rows.map((r) => [r._id, r.sum]));
}

/** Everything a statement line can pay: issued invoices and read sales copies (in), read purchase bills (out). */
export async function openItems(userId) {
  const [invoices, uploads, sums] = await Promise.all([
    Invoice.find({userId, status: 'issued'}, {number: 1, date: 1, client: 1, totals: 1, clientId: 1}).lean(),
    Upload.find({userId, kind: {$in: ['sale', 'purchase']}, status: 'read', 'bill.total': {$gt: 0}}, {file: 0}).lean(),
    matchedSums(userId),
  ]);
  const items = [
    ...invoices.map((i) => ({
      id: String(i._id),
      kind: 'invoice',
      side: 'in',
      number: i.number,
      date: i.date,
      party: i.client?.name,
      clientId: i.clientId,
      total: i.totals.total,
    })),
    ...uploads.map((u) => ({
      id: String(u._id),
      kind: 'upload',
      side: u.kind === 'sale' ? 'in' : 'out',
      number: u.bill.number,
      date: u.bill.date ?? indiaDay(u.createdAt),
      party: u.bill.party,
      clientId: u.clientId,
      total: u.bill.total,
    })),
  ];
  return items.map((i) => ({...i, received: sums.get(i.id) ?? 0, open: i.total - (sums.get(i.id) ?? 0)}));
}

/** Ties a statement line to an item, once: the update only matches a line that has no match yet. */
export async function matchTxn(userId, txnId, item, by) {
  return Txn.findOneAndUpdate(
    {_id: txnId, userId, 'match.id': {$exists: false}},
    // A line paid against a bill is that bill's payment, so a head put on it before goes.
    {$set: {match: {kind: item.kind, id: item.id, by}}, $unset: {head: 1}},
    {new: true},
  ).lean();
}

/** Matches every unmatched line that has exactly one sensible item (see `suggestMatches`). */
export async function autoMatch(userId) {
  const [txns, items] = await Promise.all([
    Txn.find({userId, 'match.id': {$exists: false}, head: {$exists: false}})
      .sort({date: 1})
      .limit(5000)
      .lean(),
    openItems(userId),
  ]);
  const open = items.filter((i) => i.open > 0);
  const pairs = suggestMatches(
    txns.map((t) => ({id: String(t._id), date: t.date, narration: t.narration, amount: t.amount})),
    open,
  );
  let matched = 0;
  for (const p of pairs) {
    if (
      await matchTxn(
        userId,
        p.txnId,
        open.find((i) => i.id === p.itemId),
        'auto',
      )
    )
      matched++;
  }
  return matched;
}

/** A client's statement of account: their invoices and what came in against each, oldest first, with a balance. */
export async function clientStatement(userId, clientId) {
  const items = (await openItems(userId)).filter((i) => i.side === 'in' && i.clientId === clientId);
  const ids = items.map((i) => i.id);
  const receipts = await Txn.find(
    {userId, 'match.id': {$in: ids}},
    {date: 1, narration: 1, amount: 1, ref: 1, match: 1},
  )
    .sort({date: 1})
    .lean();
  const rows = [
    ...items.map((i) => ({date: i.date, what: `Invoice ${i.number ?? ''}`.trim(), debit: i.total, credit: 0})),
    ...receipts.map((r) => {
      const i = items.find((x) => x.id === r.match.id);
      return {date: r.date, what: `Received · ${i?.number ?? ''} ${r.ref ?? ''}`.trim(), debit: 0, credit: r.amount};
    }),
  ].sort((a, b) => a.date.localeCompare(b.date) || b.debit - a.debit);
  let balance = 0;
  for (const r of rows) r.balance = balance += r.debit - r.credit;
  return {
    rows,
    billed: items.reduce((n, i) => n + i.total, 0),
    received: items.reduce((n, i) => n + i.received, 0),
    balance,
  };
}
