// A shop's side: ask to join, find a customer and verify them with an OTP, see their tokenized profile and what is
// safe to give, add udhar for them to approve, and see the ledger and settlements.
import {Router} from 'express';
import {z} from 'zod';
import {ApiError, callService, conflict, notFound, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {finishCheck, startCheck, tokenized} from '../lib/lookup.js';
import {entryToApprove, toTeam} from '../lib/notices.js';
import {Bill} from '../models/Bill.js';
import {Entry} from '../models/Entry.js';
import {Link} from '../models/Link.js';
import {Merchant} from '../models/Merchant.js';
import {MerchantMember} from '../models/MerchantMember.js';
import {lendingOpen} from './me.routes.js';
import {takeDaySlot} from '../lib/velocity.js';
import {settings} from '../models/Settings.js';
import {atLeast, joinCode, myShop, shopOf} from '../lib/team.js';
import {detailsOf, detailsProblem, gstinFree} from './business.routes.js';

export const shopRoutes = Router();

/**
 * Onboarding from the console. With no business yet (or a request turned down), it is a request, as from the public
 * page. Once the team approved the request (invited), it is the live review: the details again, the owner's issued
 * Bharat ID and the terms. Details can change until the team decides; an approved business's are locked.
 */
shopRoutes.post('/shop/apply', validate(z.object({consent: z.literal(true)}).passthrough()), async (req, res) => {
  const userId = req.user.sub;
  const problem = detailsProblem(req.body);
  if (problem) throw new ApiError(400, 'BAD_DETAILS', problem);
  const details = detailsOf(req.body);
  if (await MerchantMember.exists({userId}))
    throw conflict('ON_A_TEAM', 'You work for a business on Capital; leave its team before starting your own');
  const existing = await Merchant.findOne({userId}).lean();
  if (['approved', 'paused'].includes(existing?.status))
    throw conflict('ALREADY_JOINED', 'Your business is already approved. Write to support to change its details.');
  await gstinFree(details.gstin, existing?._id);
  const live = Boolean(existing?.invitedAt);
  let owner;
  if (live) {
    const id = await callService(config.identityUrl, '/internal/capital-profile', {userId});
    if (id.status !== 'approved')
      throw conflict('NEEDS_BHARAT_ID', 'Get your Bharat ID first; a business goes live with it');
    owner = {name: id.name, bharatId: id.bharatId};
  }
  const set = {
    ...details,
    ...(owner && {owner}),
    consentAt: new Date(),
    submittedAt: new Date(),
    reason: '',
    status: live ? 'live_review' : 'requested',
  };
  const m = existing
    ? await Merchant.findOneAndUpdate({_id: existing._id, status: existing.status}, {$set: set}, {new: true})
    : await Merchant.create({userId, ...set});
  if (!m) throw conflict('CHANGED', 'Your business was just updated. Look again.');
  toTeam(
    live ? 'Business ready to go live' : 'New business request',
    `${m.legalName} (${m.shopName}) ${live ? 'sent its details with the owner’s Bharat ID.' : 'asks to join Capital for Business.'}`,
    `capital-merchant-${m._id}`,
  );
  res.status(201).json({data: m});
});

const find = z.object({by: z.enum(['mobile', 'email', 'bharatId']), value: z.string().trim().min(3).max(120)});

/** Step 1: find the customer and send them a code. */
shopRoutes.post('/shop/lookup', validate(find), async (req, res) => {
  await lendingOpen();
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
      // The owner is always the one paid, whoever on the team verified the customer.
      {$set: {verifiedAt: new Date(), status: 'active', merchantUserId: shop.userId}},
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
    await lendingOpen();
    const shop = await myShop(req);
    const link = await ownLink(req, shop);
    const amount = Math.round(req.body.amountRupees * 100);
    const view = await tokenized(link.customerId, amount);
    if (view.idStatus !== 'approved') throw conflict('ID_NOT_LIVE', 'This customer has no live Bharat ID');
    if (!view.agreementUntil)
      throw conflict('NO_AGREEMENT', 'This customer has not signed a Pirento Capital agreement yet');
    if (!view.quote.ok) throw conflict('OVER_LIMIT', `Safe up to ${view.safeUpTo / 100} rupees just now`);
    await takeDaySlot(link.customerId, String(shop._id), await settings());
    const entry = await Entry.create({
      linkId: String(link._id),
      merchantId: String(shop._id),
      customerId: link.customerId,
      amount,
      note: req.body.note,
      addedBy: req.user.sub,
    });
    entryToApprove(entry, shop.shopName);
    res.status(201).json({data: entry});
  },
);

/** The shop's customers, entries this month and bills. */
/** The business console in one call: the owner's Bharat ID, the company, and once approved its customers and money. */
shopRoutes.get('/shop', async (req, res) => {
  const userId = req.user.sub;
  const [{merchant: m, role}, id] = await Promise.all([
    shopOf(userId),
    callService(config.identityUrl, '/internal/capital-profile', {userId}),
  ]);
  const owner = {idStatus: id.status, name: id.name, bharatId: id.bharatId};
  const digio = {sdk: config.digio.sdk, environment: config.digio.environment}; // the video KYC at the shop
  // A manager or cashier of a business not live yet sees only that it is not open.
  if (m?.status !== 'approved') return res.json({data: {owner, merchant: role === 'owner' ? m : null, role, digio}});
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
  const code = m.code ?? (await joinCode(m));
  // A cashier works with customers and entries; the money is for the owner and managers.
  const money = atLeast(role, 'manager');
  res.json({
    data: {
      owner,
      role,
      merchant: {...m, code},
      customers,
      entries,
      bills: money ? bills : [],
      stats: money ? stats : {...stats, toReceive: null, received: null, defaulted: null, fees: null},
      digio,
    },
  });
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
