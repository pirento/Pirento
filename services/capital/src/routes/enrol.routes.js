// A Capital business starts Bharat IDs for its customers at the shop: a code to the customer's mobile that they
// read out (their consent), their email, the seven steps filled with them, and an Aadhaar OTP check with them there.
// The person signs the declaration and sets the PIN from their own link, then submits; our team reviews it and
// issues a Basic Bharat ID. The video KYC is the holder's own, on their phone later, and makes it Full. The
// identity service keeps each application to the business that began it.
import {Router} from 'express';
import {z} from 'zod';
import {toPhone} from '@pirento/shared';
import {ApiError, badInput, callService, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Merchant} from '../models/Merchant.js';

export const enrolRoutes = Router();

/** Only an approved business, and only its own applications. */
enrolRoutes.use('/shop/enrol', async (req, _res, next) => {
  const m = await Merchant.findOne({userId: req.user.sub}).lean();
  if (m?.status !== 'approved') throw new ApiError(403, 'NOT_A_SHOP', 'Only approved businesses can do this');
  req.merchant = m;
  next();
});
const ask = (path, req, body = {}) =>
  callService(config.identityUrl, `/internal/capital/enrol/${path}`, {merchantId: String(req.merchant._id), ...body});

enrolRoutes.get('/shop/enrol', async (req, res) => res.json({data: await ask('list', req)}));

// The code is keyed to this business and this mobile, so it proves that person agreed to this business starting it.
const codeFor = (req, phone) => ({purpose: `capital-enrol-${req.merchant._id}-${phone.slice(-10)}`, channel: 'mobile'});

/** Step 1: a code to the customer's mobile; they read it out to the business. */
enrolRoutes.post('/shop/enrol/code', validate(z.object({mobile: z.string().max(20)})), async (req, res) => {
  const phone = toPhone(req.body.mobile);
  if (!phone) throw badInput('Enter a 10-digit mobile number');
  const sent = await callService(config.authUrl, '/internal/codes/send-to', {
    ...codeFor(req, phone),
    phone,
    brand: `${req.merchant.shopName} on Pirento`,
  });
  res.json({data: {sentTo: sent.sentTo, ...(sent.devCode && {devCode: sent.devCode})}});
});

/** Step 2: with the code they read out, the application is started and their link is sent. */
enrolRoutes.post(
  '/shop/enrol',
  validate(
    z.object({
      email: z.string().max(120),
      name: z.string().max(80).default(''),
      mobile: z.string().max(20),
      code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code they read out'),
      agreed: z.boolean(),
    }),
  ),
  async (req, res) => {
    const phone = toPhone(req.body.mobile);
    if (!phone) throw badInput('Enter a 10-digit mobile number');
    await callService(config.authUrl, '/internal/codes/check', {
      userId: req.user.sub,
      ...codeFor(req, phone),
      code: req.body.code,
    });
    const {_id, legalName, shopName} = req.merchant;
    const {code: _code, ...person} = req.body;
    res.status(201).json({
      data: await callService(config.identityUrl, '/internal/capital/enrol/start', {
        merchant: {id: String(_id), name: `${shopName} (${legalName})`.slice(0, 120)},
        ...person,
      }),
    });
  },
);

enrolRoutes.put('/shop/enrol/:id/draft/:section', async (req, res) => {
  res.json({data: await ask('draft', req, {id: req.params.id, section: req.params.section, values: req.body ?? {}})});
});

/** The Aadhaar OTP check with the customer at the shop (no video KYC: that is the holder's own, later). */
enrolRoutes.post('/shop/enrol/:id/aadhaar/start', async (req, res) => {
  res.json({data: await ask('aadhaar', req, {id: req.params.id})});
});

enrolRoutes.post('/shop/enrol/:id/aadhaar/check', async (req, res) => {
  res.json({data: await ask('aadhaar/check', req, {id: req.params.id})});
});

enrolRoutes.post('/shop/enrol/:id/remind', async (req, res) => {
  res.json({data: await ask('remind', req, {id: req.params.id})});
});
