// Pirento One selling: which member a client belongs to, the rate a member earns on each line (their plan plus the
// level bonus), TDS, commissions on wallet sales (held, then paid once), and the member's statement.
import {LOCK_DAYS, SALE_HOLD_DAYS, levelOf, oneLine, rateOf, saleKeyOf, shareOf, tdsOf} from '@pirento/shared';
import {callService, lastIndiaMonth} from '@pirento/shared/server';
import {config} from '../config.js';
import {Client} from '../models/Client.js';
import {Invoice} from '../models/Invoice.js';
import {Order} from '../models/Order.js';
import {Partner} from '../models/Partner.js';
import {SaleCommission} from '../models/SaleCommission.js';
import {readOneSettings} from '../models/OneSettings.js';
import {freePlan, paidPlanOf} from './plans.js';
import {saleCommissionHeld, saleCommissionPaid} from './notices.js';

const DAY = 86_400_000;

/** The member's plan now: a running paid plan (rates fixed at purchase), else the free plan, else none. */
export async function planOf(partner, now = new Date()) {
  const paid = paidPlanOf(partner, now);
  if (paid) return {...paid, free: false};
  const free = await freePlan();
  return free
    ? {id: String(free._id), name: free.name, commissionPct: free.commissionPct, rates: free.rates ?? {}, free: true}
    : null;
}

/**
 * Links a customer to the member whose code they came with. The first member keeps them for LOCK_DAYS; a code of
 * their own, an unknown code or another member's link while the lock runs changes nothing. Returns the active lock.
 */
export async function lockClient({clientId, code, via, device, now = new Date()}) {
  const existing = await Client.findOne({userId: clientId}).lean();
  if (existing && existing.until > now) return existing;
  const partner = code && (await Partner.findOne({code: String(code).toUpperCase()}).lean());
  if (!partner || partner.userId === clientId) return null;
  const row = {
    code: partner.code,
    partnerUserId: partner.userId,
    via,
    since: now,
    until: new Date(now.getTime() + LOCK_DAYS * DAY),
    sameDevice: Boolean(device && partner.device && device === partner.device),
  };
  try {
    // An ended lock is replaced only if it is still the one read (two links opened at once: one wins).
    if (existing) {
      return await Client.findOneAndUpdate({_id: existing._id, until: existing.until}, {$set: row}, {new: true}).lean();
    }
    return (await Client.create({userId: clientId, ...row})).toObject();
  } catch (err) {
    if (err.code !== 11000) throw err;
    return Client.findOne({userId: clientId}).lean();
  }
}

/** The member code a customer is with on a date, or null. */
export async function codeOf(userId, at = new Date()) {
  const c = await Client.findOne({userId, since: {$lte: at}, until: {$gt: at}}, {code: 1}).lean();
  return c?.code ?? null;
}

/** What a member's clients paid for in a period (paise): completed orders and wallet sales that earned. */
export async function salesOf(userId, from, to) {
  const [orders, sales] = await Promise.all([
    Order.aggregate([
      {$match: {'commission.userId': userId, 'commission.at': {$gte: from, $lt: to}}},
      {$group: {_id: null, n: {$sum: '$amount'}}},
    ]),
    SaleCommission.aggregate([
      {$match: {userId, status: {$ne: 'void'}, createdAt: {$gte: from, $lt: to}}},
      {$group: {_id: null, n: {$sum: '$sale'}}},
    ]),
  ]);
  return (orders[0]?.n ?? 0) + (sales[0]?.n ?? 0);
}

/** The level a member holds this month, from last month's sales. */
export async function levelNow(partner, now = new Date(), settings) {
  const s = settings ?? (await readOneSettings());
  if (!s.levels?.length) return null;
  const {from, to} = lastIndiaMonth(now);
  return levelOf(s.levels, await salesOf(partner.userId, new Date(from), new Date(to)));
}

/** A member's share of `amount` on one line today: the plan's rate plus the level bonus, then TDS. Null if none. */
export async function shareFor(partner, key, amount, now = new Date()) {
  if (!oneLine(key) || !amount) return null;
  const settings = await readOneSettings();
  const base = rateOf(await planOf(partner, now), key);
  if (!base) return null;
  const level = await levelNow(partner, now, settings);
  const pct = base + (level?.bonusPct ?? 0);
  const gross = shareOf(amount, pct);
  if (gross <= 0) return null;
  return {pct, amount: gross, tds: tdsOf(gross, settings.tds, Boolean(partner.pan?.last4))};
}

/** Credits a member's share once by `ref`: the gross less TDS. */
export const creditShare = (userId, c, ref, note) =>
  callService(config.walletUrl, '/internal/credit', {
    userId,
    amount: c.amount - (c.tds ?? 0),
    ref,
    note: `${note}${c.tds ? ` (TDS ₹${(c.tds / 100).toFixed(2)} kept)` : ''}`.slice(0, 140),
  });

/**
 * Wallet sales by clients become commissions: each sale's invoice (one per ref) earns once, if the buyer was the
 * member's client when they bought. Held SALE_HOLD_DAYS, then paid unless the sale was refunded or its invoice
 * cancelled. Every copy runs this hourly; each row is claimed by a conditional update.
 */
export async function sweepSaleCommissions(now = new Date()) {
  const since = new Date(now - 60 * DAY);
  const clients = await Client.find({until: {$gt: since}}).lean();
  let made = 0;
  if (clients.length) {
    const byUser = new Map(clients.map((c) => [c.userId, c]));
    const invoices = await Invoice.find(
      {ref: {$type: 'string'}, status: 'issued', userId: {$in: [...byUser.keys()]}, issuedAt: {$gte: since}},
      {ref: 1, userId: 1, issuedAt: 1, invoiceNo: 1, 'amounts.total': 1},
    ).lean();
    const done = new Set(
      (await SaleCommission.find({ref: {$in: invoices.map((i) => i.ref)}}, {ref: 1}).lean()).map((s) => s.ref),
    );
    for (const inv of invoices.filter((i) => !done.has(i.ref))) {
      const client = byUser.get(inv.userId);
      const key = saleKeyOf(inv.ref);
      if (!key || inv.issuedAt < client.since || inv.issuedAt >= client.until) continue;
      const partner = await Partner.findOne({userId: client.partnerUserId}).lean();
      const share = partner && (await shareFor(partner, key, inv.amounts?.total ?? 0, inv.issuedAt));
      if (!share) continue;
      try {
        const row = await SaleCommission.create({
          ref: inv.ref,
          invoiceNo: inv.invoiceNo,
          userId: partner.userId,
          clientId: inv.userId,
          key,
          sale: inv.amounts.total,
          ...share,
          payAfter: new Date(inv.issuedAt.getTime() + SALE_HOLD_DAYS * DAY),
        });
        made++;
        saleCommissionHeld(row);
      } catch (err) {
        if (err.code !== 11000) throw err; // another copy made it
      }
    }
  }
  return {made, paid: await payHeld(now)};
}

/** Pays held sale commissions whose wait is over. Refunded or cancelled sales pay nothing. */
export async function payHeld(now = new Date()) {
  let paid = 0;
  for (let i = 0; i < 200; i++) {
    const row = await SaleCommission.findOneAndUpdate(
      {
        status: {$in: ['held', 'paying']},
        payAfter: {$lte: now},
        $or: [{lockUntil: {$exists: false}}, {lockUntil: {$lt: now}}],
      },
      {$set: {status: 'paying', lockUntil: new Date(now.getTime() + 10 * 60_000)}},
      {new: true},
    );
    if (!row) break;
    try {
      const [refunded, invoice] = await Promise.all([
        callService(config.walletUrl, '/internal/refunded', {refs: [`refund-${row.ref}`]}),
        Invoice.findOne({ref: row.ref}, {status: 1}).lean(),
      ]);
      if (refunded.length || invoice?.status === 'cancelled') {
        await SaleCommission.updateOne({_id: row._id}, {$set: {status: 'void', reason: 'Refunded'}});
        continue;
      }
      const line = oneLine(row.key);
      await creditShare(row.userId, row, `commission-sale-${row._id}`, `Pirento One commission, ${line.name}`);
      await SaleCommission.updateOne(
        {_id: row._id},
        {$set: {status: 'paid', paidAt: new Date()}, $unset: {lockUntil: 1}},
      );
      saleCommissionPaid(row);
      paid++;
    } catch (err) {
      // Stays 'paying' with its lock: the next run after the lock tries again (the wallet applies the ref once).
      console.error('sale commission', String(row._id), err.message);
    }
  }
  return paid;
}

/** A member's earnings in a period, month by month and line by line: gross, TDS and what reached the wallet. */
export async function statementOf(userId, from, to) {
  const [orders, sales] = await Promise.all([
    Order.find(
      {'commission.userId': userId, 'commission.paid': true, 'commission.at': {$gte: from, $lt: to}},
      {orderNo: 1, serviceName: 1, product: 1, amount: 1, commission: 1},
    ).lean(),
    SaleCommission.find({userId, status: 'paid', paidAt: {$gte: from, $lt: to}}).lean(),
  ]);
  const rows = [
    ...orders.map((o) => ({
      at: o.commission.at,
      key: o.commission.key ?? o.product,
      what: `Order #${o.orderNo} · ${o.serviceName}`,
      sale: o.amount,
      gross: o.commission.amount,
      tds: o.commission.tds ?? 0,
    })),
    ...sales.map((s) => ({
      at: s.paidAt,
      key: s.key,
      what: `${oneLine(s.key)?.name ?? s.key} · ${s.invoiceNo ?? ''}`.trim(),
      sale: s.sale,
      gross: s.amount,
      tds: s.tds ?? 0,
    })),
  ].sort((a, b) => a.at - b.at);
  const sum = (list) => ({
    sale: list.reduce((n, r) => n + r.sale, 0),
    gross: list.reduce((n, r) => n + r.gross, 0),
    tds: list.reduce((n, r) => n + r.tds, 0),
  });
  const group = (by) => Object.entries(Object.groupBy(rows, by)).map(([k, list]) => ({key: k, ...sum(list)}));
  return {
    rows,
    total: sum(rows),
    byMonth: group((r) => new Date(r.at.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 7)),
    byLine: group((r) => r.key),
  };
}
