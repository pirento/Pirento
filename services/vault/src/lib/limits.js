// What a person may keep: the free limits, or the running Vault plan's. Nominees, trusted contacts and family
// members are counted slots on VaultUsage, each taken by one conditional update, so two requests at once never pass
// the limit.
import {VAULT_FREE} from '@pirento/shared';
import {ApiError} from '@pirento/shared/server';
import {config} from '../config.js';
import {Person} from '../models/Person.js';
import {VaultShare} from '../models/VaultShare.js';
import {VaultUsage} from '../models/VaultUsage.js';

export const runningPlan = (usage, now = new Date()) => (usage?.plan?.until > now ? usage.plan : null);

export async function limitsOf(userId) {
  const usage = await VaultUsage.findOne({userId}).lean();
  const plan = runningPlan(usage);
  return {
    plan,
    quotaBytes: plan ? plan.storageMb * 1024 * 1024 : config.quotaBytes,
    nominee: plan?.nominees ?? VAULT_FREE.nominees,
    trusted: VAULT_FREE.trusted,
    family: plan?.family ?? VAULT_FREE.family,
    used: usage?.people ?? {},
  };
}

/** First use: start the counters at what the person already has. */
async function seed(userId) {
  const has = await VaultUsage.exists({userId, people: {$exists: true}});
  if (has) return;
  const [nominee, trusted, viewers] = await Promise.all([
    Person.countDocuments({userId, role: 'nominee'}),
    Person.countDocuments({userId, role: 'trusted'}),
    VaultShare.distinct('viewerId', {ownerId: userId}),
  ]);
  await VaultUsage.updateOne(
    {userId, people: {$exists: false}},
    {$set: {people: {nominee, trusted, family: viewers.length}}, $setOnInsert: {used: 0}},
    {upsert: true},
  ).catch((err) => {
    if (err.code !== 11000) throw err; // another request seeded it first
  });
}

const WORDS = {nominee: 'nominees', trusted: 'trusted contacts', family: 'family members'};

/** Takes one slot of `kind` (nominee, trusted, family) or refuses with the limit. */
export async function takeSlot(userId, kind) {
  await seed(userId);
  const limit = (await limitsOf(userId))[kind];
  const took = await VaultUsage.updateOne({userId, [`people.${kind}`]: {$lt: limit}}, {$inc: {[`people.${kind}`]: 1}});
  if (!took.modifiedCount) {
    throw new ApiError(409, 'LIMIT', `Your vault holds up to ${limit} ${WORDS[kind]}. A Vault plan holds more.`);
  }
}

export const giveSlot = (userId, kind) =>
  VaultUsage.updateOne({userId, [`people.${kind}`]: {$gt: 0}}, {$inc: {[`people.${kind}`]: -1}});
