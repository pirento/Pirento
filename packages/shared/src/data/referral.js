// Customer referral: a friend's first order gets a discount with your invite code, and once that order is completed you
// get a one-time code of your own. Codes only, never cash; on with REFERRALS=on (default on off production).
export const REFERRAL = {
  friendPercent: 10, // off the friend's first paid order
  friendMaxRupees: 500, // at most this much off
  rewardRupees: 200, // the inviter's own code, flat off one order
  rewardMinRupees: 500, // the inviter's code needs an order of at least this
  rewardDays: 90, // the inviter's code works for this long
  rewardsPerMonth: 10, // at most this many codes earned in a calendar month
};
