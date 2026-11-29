// A person's planted sponsorships (from the orders service) and the credits each has grown since its last claim.
import {callService} from '@pirento/shared/server';
import {config} from '../config.js';
import {Claim} from '../models/Claim.js';
import {grownUnits} from './credits.js';

const treesOf = (userId) => callService(config.ordersUrl, '/internal/green-trees', {userId});

/** Each planted sponsorship with the credits it has grown since its last claim. */
export async function growing(userId, rates) {
  const trees = await treesOf(userId);
  const claims = await Claim.find({orderId: {$in: trees.map((t) => t.orderId)}}).lean();
  return trees.map((t) => {
    const c = claims.find((x) => x.orderId === t.orderId);
    const rate = rates[t.slug] ?? 0;
    const from = c?.lastClaimAt ?? t.plantedAt;
    return {...t, rate, claimedUnits: c?.claimedUnits ?? 0, growingUnits: grownUnits(t.trees, rate, from)};
  });
}
