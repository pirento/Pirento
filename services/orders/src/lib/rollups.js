// Admin → Numbers, customers: counted once per India day by a background job, so the page never groups a year of
// invoices per visit. The first visit before any run counts it live.
import mongoose from 'mongoose';
import {HOUR, MINUTE, indiaDay, runEvery} from '@pirento/shared/server';
import {Invoice} from '../models/Invoice.js';
import {customerNumbers} from './retention.js';

const DAY = 86_400_000;

export const Rollup = mongoose.model(
  'Rollup',
  new mongoose.Schema({_id: String, day: String, data: mongoose.Schema.Types.Mixed, at: Date, lockUntil: Date}),
);

/** The last 12 months of issued invoices grouped by person, then cohorts and pairs. */
export async function countCustomers(now = new Date()) {
  const since = new Date(now.getTime() - 365 * DAY);
  // First purchase ever (so an old customer returning is not counted as new), months and products in the last year.
  const inYear = (v) => ({$cond: [{$gte: ['$issuedAt', since]}, v, '$$REMOVE']});
  const buyers = await Invoice.aggregate([
    {$match: {status: 'issued', userId: {$exists: true}}},
    {
      $group: {
        _id: '$userId',
        first: {$min: '$issuedAt'},
        months: {$addToSet: inYear({$dateToString: {format: '%Y-%m', date: '$issuedAt', timezone: 'Asia/Kolkata'}})},
        products: {$addToSet: inYear('$product')},
      },
    },
    {$match: {'months.0': {$exists: true}}},
  ]).allowDiskUse(true);
  return customerNumbers(buyers, {now});
}

/** Counts today's rollup once across every copy: the claim is one upsert that misses once today's is done or taken. */
export async function rollCustomers(now = new Date()) {
  const day = indiaDay(now);
  try {
    await Rollup.updateOne(
      {_id: 'customers', day: {$ne: day}, $or: [{lockUntil: null}, {lockUntil: {$lte: now}}]},
      {$set: {lockUntil: new Date(now.getTime() + 30 * MINUTE)}},
      {upsert: true},
    );
  } catch (err) {
    if (err.code === 11000) return false; // done today, or another copy is counting
    throw err;
  }
  const data = await countCustomers(now);
  await Rollup.updateOne({_id: 'customers'}, {$set: {day, data, at: now, lockUntil: null}});
  return true;
}

/** The latest rollup with the time it was counted, else a live count. */
export async function customersNow() {
  const r = await Rollup.findById('customers').lean();
  if (r?.data) return {...r.data, asOf: r.at};
  return {...(await countCustomers()), asOf: new Date()};
}

export const startRollups = () => runEvery('numbers rollup', HOUR, () => rollCustomers());
