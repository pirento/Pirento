// A business's own work beyond udhar: its team (managers and cashiers, owner only), reminders to customers about a
// bill, the month's report as CSV, and customers joining the shop by its QR.
import {Router} from 'express';
import {z} from 'zod';
import {maskName} from '@pirento/shared';
import {ApiError, callService, conflict, notFound, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {billReminder} from '../lib/notices.js';
import {myShop, shopOf} from '../lib/team.js';
import {Bill} from '../models/Bill.js';
import {Entry} from '../models/Entry.js';
import {Link} from '../models/Link.js';
import {Merchant} from '../models/Merchant.js';
import {MEMBER_ROLES, MerchantMember} from '../models/MerchantMember.js';

export const teamRoutes = Router();

// ── The team (owner only) ──────────────────────────────────────────────────
teamRoutes.get('/shop/team', async (req, res) => {
  const shop = await myShop(req, 'owner');
  res.json({
    data: await MerchantMember.find({merchantId: String(shop._id)})
      .sort({createdAt: 1})
      .lean(),
  });
});

/** Adds a manager or cashier by email: their account is found or made, and a sign-in link goes to them. */
teamRoutes.post(
  '/shop/team',
  validate(
    z.object({
      email: z.email().trim().toLowerCase(),
      mobile: z
        .string()
        .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile')
        .optional(),
      role: z.enum(MEMBER_ROLES),
    }),
  ),
  async (req, res) => {
    const shop = await myShop(req, 'owner');
    const {userId} = await callService(config.authUrl, '/internal/account-for', {email: req.body.email, name: ''});
    if (userId === shop.userId) throw conflict('IS_OWNER', 'That is your own account');
    if (await Merchant.exists({userId})) throw conflict('HAS_BUSINESS', 'This account runs a business of its own');
    const member = await MerchantMember.create({
      merchantId: String(shop._id),
      userId,
      email: req.body.email,
      role: req.body.role,
      addedBy: req.user.sub,
    }).catch((err) => {
      if (err.code === 11000) throw conflict('ON_A_TEAM', 'This account already works for a business');
      throw err;
    });
    await callService(config.authUrl, '/internal/continue-link', {
      userId,
      ...(req.body.mobile && {phone: `+91${req.body.mobile}`}),
      brand: 'Pirento Capital for Business',
      label: shop.shopName.slice(0, 80),
      note: `You were added to ${shop.shopName} as ${req.body.role}. Use this link to open its business dashboard.`,
      next: '/capital/business/dashboard',
    }).catch((err) => console.error('capital team link', err.message));
    res.status(201).json({data: member});
  },
);

teamRoutes.delete('/shop/team/:id', async (req, res) => {
  const shop = await myShop(req, 'owner');
  const done = await MerchantMember.deleteOne({_id: req.params.id, merchantId: String(shop._id)}).catch(() => ({
    deletedCount: 0,
  }));
  if (!done.deletedCount) throw notFound('No one on your team has this id');
  res.json({data: {removed: true}});
});

// ── Reminders and the report (manager and up) ─────────────────────────────
/** Reminds the customer of an unpaid bill, at most once a day. */
teamRoutes.post('/shop/bills/:id/remind', async (req, res) => {
  const shop = await myShop(req, 'manager');
  const bill = await Bill.findOne({
    _id: req.params.id,
    merchantId: String(shop._id),
    status: {$in: ['open', 'signed', 'defaulted']},
  })
    .lean()
    .catch(() => null);
  if (!bill) throw notFound('No unpaid bill of your business has this number');
  billReminder(bill, shop.shopName);
  res.json({data: {sent: true}});
});

const csv = (rows) =>
  rows.map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
const rupees = (paise) => (paise / 100).toFixed(2);

/** One month (India time) as CSV: every entry, then the bills, with customers' names masked. */
teamRoutes.get('/shop/report', async (req, res) => {
  const shop = await myShop(req, 'manager');
  const month = String(req.query.month ?? '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError(400, 'BAD_MONTH', 'Pick a month as YYYY-MM');
  const [y, m] = month.split('-').map(Number);
  const from = new Date(`${month}-01T00:00:00+05:30`);
  const to = new Date(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01T00:00:00+05:30`);
  const merchantId = String(shop._id);
  const [entries, bills] = await Promise.all([
    Entry.find({merchantId, createdAt: {$gte: from, $lt: to}})
      .sort({createdAt: 1})
      .lean(),
    Bill.find({merchantId, month}).sort({no: 1}).lean(),
  ]);
  const ids = [...new Set([...entries, ...bills].map((x) => x.customerId))];
  const names = Object.fromEntries(
    await Promise.all(
      ids.map(async (userId) => {
        const p = await callService(config.identityUrl, '/internal/capital-profile', {userId}).catch(() => ({}));
        return [userId, maskName(p.name)];
      }),
    ),
  );
  const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata'}) : '');
  const body = csv([
    [`${shop.shopName} (${shop.legalName}), GSTIN ${shop.gstin}: udhar for ${month}`],
    [],
    ['Entries'],
    ['Date', 'Customer', 'Amount (Rs)', 'What', 'Status', 'Bill'],
    ...entries.map((e) => [
      day(e.createdAt),
      names[e.customerId],
      rupees(e.amount),
      e.note,
      e.status,
      bills.find((b) => String(b._id) === e.billId)?.no ?? '',
    ]),
    [],
    ['Bills'],
    ['Bill', 'Customer', 'Total (Rs)', 'Pirento fee (Rs)', 'To you (Rs)', 'Due', 'Status', 'Paid on'],
    ...bills.map((b) => [
      b.no,
      names[b.customerId],
      rupees(b.total),
      rupees(b.fee),
      rupees(b.total - b.fee),
      day(b.dueAt),
      b.status,
      day(b.paidAt),
    ]),
  ]);
  res.set({
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="capital-${month}.csv"`,
    'cache-control': 'no-store',
  });
  // A byte-order mark first, so spreadsheet apps open the UTF-8 file with its letters intact.
  res.send(String.fromCharCode(0xfeff) + body);
});

// ── Joining a shop by its QR ───────────────────────────────────────────────
/** What the QR page shows before signing in: the shop's public name, never its owner or numbers. */
teamRoutes.get('/business/shops/:code', async (req, res) => {
  const m = /^[A-Z2-9]{6}$/.test(req.params.code)
    ? await Merchant.findOne({code: req.params.code, status: 'approved'}, {shopName: 1, city: 1, category: 1}).lean()
    : null;
  if (!m) throw notFound('No open shop has this code');
  res.json({data: {shopName: m.shopName, city: m.city, category: m.category}});
});

/**
 * The signed-in person joins the shop themselves: their own sign-in is their consent, so no code is read out.
 * Every entry is still theirs to approve.
 */
export const joinRoutes = Router();
joinRoutes.post('/join/:code', async (req, res) => {
  const userId = req.user.sub;
  const m = /^[A-Z2-9]{6}$/.test(req.params.code)
    ? await Merchant.findOne({code: req.params.code, status: 'approved'}).lean()
    : null;
  if (!m) throw notFound('No open shop has this code');
  const {merchant: mine} = await shopOf(userId);
  if (mine && String(mine._id) === String(m._id)) throw conflict('OWN_SHOP', 'This is your own business');
  const link = await Link.findOneAndUpdate(
    {merchantId: String(m._id), customerId: userId},
    {$set: {verifiedAt: new Date(), status: 'active', merchantUserId: m.userId, via: 'qr'}},
    {upsert: true, new: true},
  );
  res.json({data: {linkId: link._id, shopName: m.shopName}});
});
