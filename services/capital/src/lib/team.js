// Who may act for a Capital business: its owner, a manager or a cashier. A cashier finds customers and adds udhar;
// a manager also sees settlements, sends reminders, downloads reports and starts Bharat IDs; only the owner changes
// the company and the team. Money always goes to the owner's wallet.
import crypto from 'node:crypto';
import {ApiError} from '@pirento/shared/server';
import {Merchant} from '../models/Merchant.js';
import {MerchantMember} from '../models/MerchantMember.js';

export const RANK = {cashier: 1, manager: 2, owner: 3};
export const atLeast = (role, need) => RANK[role] >= RANK[need];

/** The business this person acts for and their role in it: {merchant, role}, or {} when none. */
export async function shopOf(userId) {
  const own = await Merchant.findOne({userId}).lean();
  if (own) return {merchant: own, role: 'owner'};
  const member = await MerchantMember.findOne({userId}).lean();
  const merchant = member && (await Merchant.findById(member.merchantId).lean());
  return merchant ? {merchant, role: member.role} : {};
}

/** The approved business the signed-in person acts for, at `need` or above; sets req.shopRole. */
export async function myShop(req, need = 'cashier') {
  const {merchant, role} = await shopOf(req.user.sub);
  if (merchant?.status !== 'approved') throw new ApiError(403, 'NOT_A_SHOP', 'Only approved businesses can do this');
  if (!atLeast(role, need))
    throw new ApiError(
      403,
      'NOT_ALLOWED',
      need === 'owner' ? 'Only the owner can do this' : 'Ask the owner or a manager',
    );
  req.shopRole = role;
  return merchant;
}

// No 0/O or 1/I, so a code read aloud or off a printout is not misread.
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.randomBytes(6)].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('');

/** The shop's join code, made once (a clash with another shop's code just tries again). */
export async function joinCode(m) {
  for (let i = 0; i < 5; i++) {
    try {
      const done = await Merchant.findOneAndUpdate(
        {_id: m._id, code: {$exists: false}},
        {$set: {code: newCode()}},
        {new: true},
      ).lean();
      return done?.code ?? (await Merchant.findById(m._id, {code: 1}).lean()).code;
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new ApiError(503, 'TRY_AGAIN', 'Try again in a moment');
}
