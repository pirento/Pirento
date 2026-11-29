// Pirento Capital for Business's public door: a business asks to join without signing in, as with Bharat ID for
// Business. The team approves the request, which makes or finds the owner's account and sends a sign-in link.
import {Router} from 'express';
import {ApiError, badInput, conflict} from '@pirento/shared/server';
import {MERCHANT_FIELDS, cleanMerchant, merchantProblems} from '@pirento/shared';
import {toTeam} from '../lib/notices.js';
import {Merchant} from '../models/Merchant.js';

export const businessRoutes = Router();

/** The first problem in a business's details, as one message, or nothing. */
export function detailsProblem(body) {
  const problems = merchantProblems(body);
  const field = Object.keys(problems)[0];
  return field ? `${MERCHANT_FIELDS.find((f) => f.id === field).label}: ${problems[field]}` : '';
}

/** The details as stored: cleaned, the mobile as 10 digits. */
export function detailsOf(body) {
  const d = cleanMerchant(body);
  d.phone = d.phone.replace(/^(\+91|0)/, '').replace(/\s/g, '');
  d.email = d.email.toLowerCase();
  return d;
}

/** One business per GSTIN while it is anywhere short of rejected. */
export async function gstinFree(gstin, notId) {
  if (await Merchant.exists({gstin, status: {$ne: 'rejected'}, ...(notId && {_id: {$ne: notId}})}))
    throw conflict('GSTIN_TAKEN', 'A business with this GSTIN has already asked to join');
}

businessRoutes.post('/business/requests', async (req, res) => {
  // Bots fill the hidden field; they are told it worked and nothing is kept.
  if (req.body?.website_confirm) return res.status(201).json({data: {received: true}});
  if (req.body?.acceptTerms !== true) throw badInput('Tick the box to accept the terms');
  const problem = detailsProblem(req.body ?? {});
  if (problem) throw new ApiError(400, 'BAD_DETAILS', problem);
  const details = detailsOf(req.body);
  await gstinFree(details.gstin);
  if (await Merchant.exists({email: details.email, status: {$in: ['requested', 'invited', 'live_review']}}))
    throw conflict('ALREADY_ASKED', 'A request from this email is already with our team');
  const m = await Merchant.create({...details, consentAt: new Date(), submittedAt: new Date()});
  toTeam(
    'New business request',
    `${m.legalName} (${m.shopName}) asks to join Capital for Business.`,
    `capital-merchant-${m._id}`,
  );
  res.status(201).json({data: {received: true}});
});
