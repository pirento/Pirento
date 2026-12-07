// Customer referral: each customer's invite code (a Coupon with `referrerId`) and the one-time code they earn when a
// friend's first order is completed (a Coupon with `ownerId`). Codes only, never cash; rules in REFERRAL.
import {randomBytes} from 'node:crypto';
import {REFERRAL} from '@pirento/shared';
import {env, isProduction} from '@pirento/shared/server';
import {Coupon} from '../models/Coupon.js';
import {Order} from '../models/Order.js';
import {referralReward} from './notices.js';

export const referralsOn = () => env('REFERRALS', isProduction() ? 'off' : 'on') === 'on';

// No 0/O or 1/I, so a code read out over the phone is typed right.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codeOf = (prefix) => prefix + [...randomBytes(6)].map((b) => ALPHABET[b % ALPHABET.length]).join('');

/** The person's invite code, made the first time they ask; one each (unique `referrerId`), so two tabs share it. */
export async function inviteCode(userId) {
  const found = await Coupon.findOne({referrerId: userId}).lean();
  if (found) return found;
  try {
    return await Coupon.create({
      code: codeOf('INV'),
      kind: 'percent',
      value: REFERRAL.friendPercent,
      maxOffRupees: REFERRAL.friendMaxRupees,
      referrerId: userId,
      createdBy: 'referral',
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    return Coupon.findOne({referrerId: userId}).lean(); // the other request made it first
  }
}

/**
 * Once a friend's order with an invite code is completed, the inviter gets their own code: only when it was the
 * friend's first paid order, at most `rewardsPerMonth` a month, and once per order (unique `rewardFor`).
 */
export async function rewardReferrer(order) {
  if (!order.coupon || !referralsOn()) return null;
  const invite = await Coupon.findOne({code: order.coupon, referrerId: {$exists: true}}).lean();
  if (!invite || invite.referrerId === order.userId) return null;
  const earlier = await Order.exists({userId: order.userId, paidAt: {$lt: order.paidAt}, _id: {$ne: order._id}});
  if (earlier) return null;
  const month = new Date();
  month.setUTCDate(1);
  month.setUTCHours(0, 0, 0, 0);
  const thisMonth = await Coupon.countDocuments({
    ownerId: invite.referrerId,
    rewardFor: {$exists: true},
    createdAt: {$gte: month},
  });
  if (thisMonth >= REFERRAL.rewardsPerMonth) return null; // shortcut: read then write, so two at once may pass; a month cap, not money moving
  try {
    const reward = await Coupon.create({
      code: codeOf('THX'),
      kind: 'flat',
      value: REFERRAL.rewardRupees,
      minAmount: REFERRAL.rewardMinRupees,
      maxUses: 1,
      expiresAt: new Date(Date.now() + REFERRAL.rewardDays * 86_400_000),
      ownerId: invite.referrerId,
      rewardFor: String(order._id),
      createdBy: 'referral',
    });
    referralReward(invite.referrerId, reward);
    return reward;
  } catch (err) {
    if (err.code === 11000) return null; // already rewarded for this order
    throw err;
  }
}

/** What the person sees: their invite code, how many friends used it, and the codes they earned. */
export async function referralOf(userId) {
  if (!referralsOn()) return {on: false};
  const invite = await inviteCode(userId);
  const rewards = await Coupon.find({ownerId: userId, rewardFor: {$exists: true}})
    .sort({createdAt: -1})
    .limit(50)
    .lean();
  return {
    on: true,
    code: invite.code,
    friends: invite.uses,
    rewards: rewards.map((c) => ({
      code: c.code,
      value: c.value,
      minAmount: c.minAmount,
      used: c.uses >= c.maxUses,
      expiresAt: c.expiresAt,
    })),
  };
}
