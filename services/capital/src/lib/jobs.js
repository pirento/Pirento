// Pirento Capital's timed work, on every copy: last month's bills each hour (made once by a unique index) and
// collection, reminders and defaults each hour (each bill claimed by a conditional update), and agreement renewals.
import {HOUR, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {makeMonthBills} from './bills.js';
import {runCollection} from './collect.js';
import {remindAgreements} from './agreement.js';

export function startJobs() {
  if (!config.lendingOn) return;
  runEvery('capital bills', HOUR, makeMonthBills);
  runEvery('capital collection', HOUR, runCollection);
  runEvery('capital agreements', HOUR, remindAgreements); // renewal 30 days ahead, and the day it ends
}
