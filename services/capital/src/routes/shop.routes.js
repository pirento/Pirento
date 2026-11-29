// A shop's side: ask to join, find a customer and verify them with an OTP, see their tokenized profile and what is
// safe to give, add udhar for them to approve, and see the ledger and settlements.
import {Router} from 'express';
import {z} from 'zod';
import {MERCHANT_FIELDS, cleanMerchant, merchantProblems} from '@pirento/shared';
import {ApiError, callService, conflict, notFound, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {finishCheck, startCheck, tokenized} from '../lib/lookup.js';
import {entryToApprove, toTeam} from '../lib/notices.js';
import {Bill} from '../models/Bill.js';
import {Entry} from '../models/Entry.js';
import {Link} from '../models/Link.js';
import {Merchant} from '../models/Merchant.js';
import {lendingOpen} from './me.routes.js';

export const shopRoutes = Router();

/**
 * Onboarding: the owner's issued Bharat ID and the company's full details, checked the same way as the form
 * (merchantProblems). They may change them while the team has not decided, and send them again after a rejection.
 */
shopRoutes.post('/shop/apply', validate(z.object({consent: z.literal(true)}).passthrough()), async (req, res) => {
  const userId = req.user.sub;
  const problems = merchantProblems(req.body);
  if (Object.keys(problems).length) {
    const [field, message] = Object.entries(problems)[0];
    throw new ApiError(400, 'BAD_DETAILS', `${MERCHANT_FIELDS.find((f) => f.id === field).label}: ${message}`);
  }
  const id = await callService(config.identityUrl, '/internal/capital-profile', {userId});
  if (id.status !== 'approved') throw conflict('NEEDS_BHARAT_ID', 'Get your Bharat ID first; businesses join with it');
  const details = cleanMerchant(req.body);
  details.phone = details.phone.replace(/^(\+91|0)/, '').replace(/\s/g, '');
  if (await Merchant.exists({gstin: details.gstin, userId: {$ne: userId}, status: {$ne: 'rejected'}}))
    throw conflict('GSTIN_TAKEN', 'Another account has already joined with this GSTIN');
  const m = await Merchant.findOneAndUpdate(
    {userId, status: {$in: ['requested', 'rejected']}},
    {
      $set: {
        ...details,
        owner: {name: id.name, bharatId: id.bharatId},
        consentAt: new Date(),
        submittedAt: new Date(),
        status: 'requested',
        reason: '',
      },
    },
    {new: true},
  )
    .then(
      (doc) =>
        doc ??
        Merchant.create({
          userId,
          ...details,
          owner: {name: id.name, bharatId: id.bharatId},
          consentAt: new Date(),
          submittedAt: new Date(),
        }),
    )
    .catch((err) => {
      if (err.code === 11000)
        throw conflict('ALREADY_JOINED', 'Your business is already approved. Write to support to change its details.');
      throw err;
    });
  toTeam(
    'New business',
    `${m.legalName} (${m.shopName}) asks to give udhar through Capital.`,
    `capital-merchant-${m._id}`,
  );
  res.status(201).json({data: m});
});

/** The signed-in person's approved shop, or a refusal. */
async function myShop(req) {
  const m = await Merchant.findOne({userId: req.user.sub}).lean();
  if (m?.status !== 'approved') throw new ApiError(403, 'NOT_A_SHOP', 'Only approved shops can do this');
  return m;
}

const find = z.object({by: z.enum(['mobile', 'email', 'bharatId']), value: z.string().trim().min(3).max(120)});

/** Step 1: find the customer and send them a code. */
shopRoutes.post('/shop/lookup', validate(find), async (req, res) => {
  lendingOpen();
  await myShop(req);
  res.json({data: await startCheck(req.user.sub, 'shop', req.body.by, req.body.value)});
});

/** Step 2: the code the customer read out. Joins them to the shop and shows their tokenized profile. */
shopRoutes.post(
  '/shop/verify',
  validate(z.object({checkId: z.string().max(40), code: z.string().regex(/^\d{6}$/)})),
  async (req, res) => {
    const shop = await myShop(req);
    const check = await finishCheck(req.user.sub, req.body.checkId, req.body.code);
    const link = await Link.findOneAndUpdate(
      {merchantId: String(shop._id), customerId: check.targetId},
      {$set: {verifiedAt: new Date(), status: 'active', merchantUserId: req.user.sub}},
      {upsert: true, new: true},
    );
    res.json({data: {linkId: link._id, profile: await tokenized(check.targetId)}});
  },
);

const ownLink = async (req, shop) => {
  const link = await Link.findOne({_id: req.params.linkId, merchantId: String(shop._id), status: 'active'})
    .lean()
    .catch(() => null);
  if (!link) throw notFound('This customer is not joined to your shop');
  return link;
};

/** The customer's tokenized profile, and the stage and safe amount for what the shop is about to give. */
shopRoutes.post(
  '/shop/customers/:linkId/quote',
  validate(z.object({amountRupees: z.number().positive().max(10_000_000).optional()})),
  async (req, res) => {
    const link = await ownLink(req, await myShop(req));
    const amount = req.body.amountRupees ? Math.round(req.body.amountRupees * 100) : 0;
    res.json({data: await tokenized(link.customerId, amount)});
  },
);

/** Adds udhar for the customer to approve with their PIN. */
shopRoutes.post(
  '/shop/customers/:linkId/entries',
  validate(z.object({amountRupees: z.number().min(1).max(10_000_000), note: z.string().trim().max(140).default('')})),
  async (req, res) => {
    lendingOpen();
    const shop = await myShop(req);
    const link = await ownLink(req, shop);
    const amount = Math.round(req.body.amountRupees * 100);
    const view = await tokenized(link.customerId, amount);
    if (view.idStatus !== 'approved') throw conflict('ID_NOT_LIVE', 'This customer has no live Bharat ID');
    if (!view.quote.ok) throw conflict('OVER_LIMIT', `Safe up to ${view.safeUpTo / 100} rupees just now`);
    const entry = await Entry.create({
      linkId: String(link._id),
      merchantId: String(shop._id),
      customerId: link.customerId,
      amount,
      note: req.body.note,
    });
    entryToApprove(entry, shop.shopName);
    res.status(201).json({data: entry});
  },
);

/** The shop's customers, entries this month and bills. */
/** The business console in one call: the owner's Bharat ID, the company, and once approved its customers and money. */
shopRoutes.get('/shop', async (req, res) => {
  const userId = req.user.sub;
  const [m, id] = await Promise.all([
    Merchant.findOne({userId}).lean(),
    callService(config.identityUrl, '/internal/capital-profile', {userId}),
  ]);
  const owner = {idStatus: id.status, name: id.name, bharatId: id.bharatId};
  if (m?.status !== 'approved') return res.json({data: {owner, merchant: m}});
  const merchantId = String(m._id);
  const [links, entries, bills] = await Promise.all([
    Link.find({merchantId, status: 'active'}).sort({updatedAt: -1}).limit(200).lean(),
    Entry.find({merchantId}).sort({createdAt: -1}).limit(200).lean(),
    Bill.find({merchantId}).sort({createdAt: -1}).limit(100).lean(),
  ]);
  const customers = await Promise.all(
    links.map(async (l) => ({
      linkId: l._id,
      since: l.verifiedAt,
      ...(await tokenized(l.customerId).catch(() => ({}))),
    })),
  );
  const sum = (rows) => rows.reduce((n, r) => n + r.total, 0);
  const stats = {
    customers: links.length,
    pending: entries.filter((e) => e.status === 'pending').length,
    unbilled: entries.filter((e) => e.status === 'approved' && !e.billId).reduce((n, e) => n + e.amount, 0),
    toReceive: sum(bills.filter((b) => ['open', 'signed', 'collecting'].includes(b.status))),
    defaulted: sum(bills.filter((b) => b.status === 'defaulted')),
    received: bills.filter((b) => b.status === 'paid').reduce((n, b) => n + b.total - b.fee, 0),
    fees: bills.filter((b) => b.status === 'paid').reduce((n, b) => n + b.fee, 0),
  };
  res.json({data: {owner, merchant: m, customers, entries, bills, stats}});
});

/** Takes back an entry the customer has not decided yet. */
shopRoutes.post('/shop/entries/:id/cancel', async (req, res) => {
  const shop = await myShop(req);
  const done = await Entry.updateOne(
    {_id: req.params.id, merchantId: String(shop._id), status: 'pending'},
    {$set: {status: 'cancelled'}},
  ).catch(() => ({modifiedCount: 0}));
  if (!done.modifiedCount) throw conflict('CHANGED', 'This entry is no longer waiting');
  res.json({data: {status: 'cancelled'}});
});
