// Pirento Black is for approved professionals only (CAs, advocates, tax professionals): which books a request acts on,
// and charging their work to the day's bill. A professional sends x-black-client: <ProClient id>; every book, document
// and report route then reads and writes that client's books (req.owner); without it, their own firm's books.
import {ApiError, indiaDay, isId} from '@pirento/shared/server';
import {Pro} from '../models/Pro.js';
import {ProClient} from '../models/ProClient.js';
import {ProDay} from '../models/ProDay.js';
import {Usage} from '../models/Usage.js';
import {readSettings} from '../models/Settings.js';

/** Sets req.owner (whose books) and, when acting for a client, req.pro and req.client. */
export async function actAs(req, _res, next) {
  const pro = await Pro.findOne({_id: req.user.sub, status: 'approved'}).lean();
  if (!pro)
    throw new ApiError(
      403,
      'NOT_PRO',
      'Pirento Black is for CAs, advocates and tax professionals our team has approved. Apply under Black → Clients.',
    );
  req.owner = req.user.sub;
  req.pro = null;
  req.client = null;
  const id = req.get('x-black-client');
  if (!id) return next();
  const client = isId(id) && (await ProClient.findOne({_id: id, proId: pro._id, status: 'active'}).lean());
  if (!client) throw new ApiError(403, 'NOT_YOUR_CLIENT', 'You no longer have access to this client’s books');
  req.owner = client.owner;
  req.pro = pro;
  req.client = client;
  next();
}

const tooMuch = () =>
  new ApiError(402, 'PRO_LIMIT', 'Today’s work has reached your daily limit. Our team can raise it; write to support.');

/**
 * Charges one piece of work done for a client to the professional's bill for today. Nothing happens for a person's
 * own work, for work with no price, or for a ref already charged. The day's total is taken by one conditional update,
 * so the team's daily limit holds across requests.
 */
export async function charge(req, {kind, ref, amount, note}) {
  if (!req.pro || !(amount > 0)) return false;
  if (req.pro.held)
    throw new ApiError(402, 'PRO_HELD', 'A daily bill of yours is unpaid. Pay it under Billing to go on.');
  if (await Usage.exists({ref})) return false;
  const {proLimit} = await readSettings();
  if (proLimit && amount > proLimit) throw tooMuch();
  const day = indiaDay();
  const key = `${req.pro._id}|${day}`;
  try {
    const took = await ProDay.findOneAndUpdate(
      {_id: key, ...(proLimit && {amount: {$lte: proLimit - amount}})},
      {$inc: {amount}},
      {upsert: true, new: true},
    );
    if (!took) throw tooMuch();
  } catch (err) {
    if (err.code === 11000) throw tooMuch(); // the day's row is over the limit, so the upsert tried a second one
    throw err;
  }
  try {
    await Usage.create({
      proId: req.pro._id,
      day,
      kind,
      ref,
      amount,
      note,
      clientId: String(req.client._id),
      client: req.client.name,
    });
  } catch (err) {
    await ProDay.updateOne({_id: key}, {$inc: {amount: -amount}});
    if (err.code === 11000) return false; // charged by a request at the same time
    throw err;
  }
  return true;
}

/** Takes back work charged today that did not go through (a refused e-stamp, a failed AI read). */
export async function uncharge(ref) {
  const u = await Usage.findOneAndDelete({ref, billId: null});
  if (u) await ProDay.updateOne({_id: `${u.proId}|${u.day}`}, {$inc: {amount: -u.amount}});
}

/** The price of one kind of work (PRICED_WORK) from admin's list, or 0. */
export const workPrice = async (kind) => (await readSettings()).workPrices?.[kind] ?? 0;
