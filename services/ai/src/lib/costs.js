// What Pirento AI costs, estimated from the tokens every answer and job logged (AiLog) at each model's price
// (lib/models.js): by day, by kind of work and by model, for admin → Pirento AI → Costs; and an hourly check of
// today's spend against the superadmin's daily budget, which warns the team once a day.
import {HOUR, alertTeam, indiaDay, runEvery} from '@pirento/shared/server';
import {AiLog} from '../models/AiLog.js';
import {readSettings} from '../models/Settings.js';
import {OPUS, costInr} from './models.js';

/** Rows grouped by India day, kind and model, with tokens and estimated rupees. */
export async function costRows(from, to = new Date()) {
  const rows = await AiLog.aggregate([
    {$match: {createdAt: {$gte: from, $lt: to}}},
    {
      $group: {
        _id: {
          day: {$dateToString: {format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30'}},
          kind: '$kind',
          model: {$ifNull: ['$model', OPUS]},
          batch: {$ifNull: ['$batch', false]},
        },
        calls: {$sum: 1},
        tokensIn: {$sum: {$ifNull: ['$tokensIn', 0]}},
        tokensOut: {$sum: {$ifNull: ['$tokensOut', 0]}},
      },
    },
  ]);
  return rows.map((r) => ({
    ...r._id,
    calls: r.calls,
    tokensIn: r.tokensIn,
    tokensOut: r.tokensOut,
    inr: costInr({...r._id, ...r}),
  }));
}

/** Totals by a field of the rows (day, kind or model). */
export function totalsBy(rows, field) {
  const out = {};
  for (const r of rows) {
    const t = (out[r[field]] ??= {calls: 0, tokensIn: 0, tokensOut: 0, inr: 0});
    t.calls += r.calls;
    t.tokensIn += r.tokensIn;
    t.tokensOut += r.tokensOut;
    t.inr += r.inr;
  }
  return out;
}

/** Today's estimate against the budget; while over it the team hears at most once an hour (alertTeam's own limit). */
export async function checkBudget(now = new Date()) {
  const {dailyBudgetInr} = await readSettings();
  if (!dailyBudgetInr) return null;
  const from = new Date(`${indiaDay(now)}T00:00:00+05:30`);
  const spent = (await costRows(from, now)).reduce((n, r) => n + r.inr, 0);
  if (spent > dailyBudgetInr) {
    alertTeam(
      `Pirento AI budget ${indiaDay(now)}`,
      `Estimated spend today is ₹${Math.round(spent)}, over the ₹${dailyBudgetInr} budget.`,
    );
  }
  return spent;
}

export const startBudgetWatch = () => runEvery('ai budget', HOUR, () => checkBudget());
