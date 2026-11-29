// A Capital business starts Bharat IDs for its customers at the shop: their email and mobile, the seven steps
// filled with them, and the video KYC (live selfie and Aadhaar through DigiLocker on Digio) on the shop's device
// with the person there. The person signs the declaration and sets the PIN from their own link, then submits; our
// team reviews and issues it as any other. The identity service keeps each application to the business that began it.
import {Router} from 'express';
import {z} from 'zod';
import {ApiError, callService, validate} from '@pirento/shared/server';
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

enrolRoutes.post(
  '/shop/enrol',
  validate(
    z.object({
      email: z.string().max(120),
      name: z.string().max(80).default(''),
      mobile: z.string().max(20),
      agreed: z.boolean(),
    }),
  ),
  async (req, res) => {
    const {_id, legalName, shopName} = req.merchant;
    res.status(201).json({
      data: await callService(config.identityUrl, '/internal/capital/enrol/start', {
        merchant: {id: String(_id), name: `${shopName} (${legalName})`.slice(0, 120)},
        ...req.body,
      }),
    });
  },
);

enrolRoutes.put('/shop/enrol/:id/draft/:section', async (req, res) => {
  res.json({data: await ask('draft', req, {id: req.params.id, section: req.params.section, values: req.body ?? {}})});
});

enrolRoutes.post('/shop/enrol/:id/kyc/start', async (req, res) => {
  res.json({data: await ask('kyc', req, {id: req.params.id})});
});

enrolRoutes.post('/shop/enrol/:id/kyc/refresh', async (req, res) => {
  res.json({data: await ask('kyc/refresh', req, {id: req.params.id})});
});

enrolRoutes.post('/shop/enrol/:id/remind', async (req, res) => {
  res.json({data: await ask('remind', req, {id: req.params.id})});
});
