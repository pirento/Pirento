// Buying credit insurance through Pirento Capital: the premium is taken from the wallet, the insurer issues the
// policy; a refusal gives the premium back. A policy left pending (a crash, a timeout) is issued again on the
// person's next visit with the same reference, which the insurer answers with the same policy.
import {callService, conflict} from '@pirento/shared/server';
import {config} from '../config.js';
import {Insurance} from '../models/Insurance.js';
import {getQuote, issue, quote} from './insurer.js';
import {credit, debit, rupees} from './money.js';
import {insuranceBought, insuranceFailed} from './notices.js';

const holderOf = async (userId) => {
  const id = await callService(config.identityUrl, '/internal/capital-profile', {userId});
  if (id.status !== 'approved') throw conflict('NEEDS_BHARAT_ID', 'Get your Bharat ID first');
  return id;
};

export const quoteFor = async (userId, cover) => quote({cover, holder: await holderOf(userId)});

/** Issues one paid policy, or refunds it when the insurer refuses. Never throws for a pending one that times out. */
async function finish(policy) {
  try {
    const p = await issue({quoteId: policy.quoteId, reference: `capital-ins-${policy._id}`});
    const done = await Insurance.findOneAndUpdate(
      {_id: policy._id, status: 'pending'},
      {$set: {status: 'active', ...p}},
      {new: true},
    );
    if (done) insuranceBought(done);
    return done;
  } catch (err) {
    if (err.code !== 'INSURER_REFUSED') return null; // not answered: stays pending, tried again on the next visit
    const failed = await Insurance.findOneAndUpdate(
      {_id: policy._id, status: 'pending'},
      {$set: {status: 'failed', reason: err.message}},
      {new: true},
    );
    if (failed) {
      await credit(
        failed.userId,
        failed.premium,
        `capital-ins-refund-${failed._id}`,
        'Credit insurance premium returned',
      );
      insuranceFailed(failed);
    }
    throw err;
  }
}

/** Pays the premium of a quote from the wallet and issues the policy. */
export async function buy(userId, quoteId) {
  await holderOf(userId);
  const q = await getQuote(quoteId);
  if (q.validTill && new Date(q.validTill) < new Date())
    throw conflict('QUOTE_EXPIRED', 'This quote has expired. Ask for a new one.');
  const policy = await Insurance.create({
    userId,
    insurer: config.insurer.name,
    quoteId,
    cover: q.cover,
    premium: q.premium,
  });
  try {
    await debit(userId, q.premium, `capital-ins-${policy._id}`, `Credit insurance premium · ${rupees(q.cover)} cover`);
  } catch (err) {
    await Insurance.updateOne({_id: policy._id}, {$set: {status: 'failed', reason: err.message}});
    throw err;
  }
  // Not answered yet: it stays pending (paid) and is finished on the next visit.
  return (await finish(policy)) ?? policy.toObject();
}

/** Finishes the person's pending policies (called on their next visit). */
export async function settlePending(userId) {
  for (const p of await Insurance.find({userId, status: 'pending'}).lean()) await finish(p).catch(() => {});
}
