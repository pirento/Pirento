// Pirento Green's timed notice: on the 1st of each month (India time), everyone whose trees grew at least one
// hundredth of a credit hears it is ready to claim. Checked every hour by every copy; a `once` key per person and
// month sends it once.
import {HOUR, callService, indiaDay, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {market} from '../models/Market.js';
import {readyToClaim} from './notices.js';
import {growing} from './trees.js';

export async function tellClaimable(now = new Date()) {
  const today = indiaDay(now);
  if (!today.endsWith('-01')) return 0;
  const m = await market();
  const owners = await callService(config.ordersUrl, '/internal/green-tree-owners', {});
  let told = 0;
  for (const userId of owners) {
    const trees = await growing(userId, m.rates ?? {}).catch(() => []);
    const units = trees.reduce((n, t) => n + t.growingUnits, 0);
    if (units >= 1) {
      readyToClaim(userId, units, today.slice(0, 7));
      told++;
    }
  }
  return told;
}

export const startNoticeJobs = () => runEvery('green claimable', HOUR, tellClaimable);
