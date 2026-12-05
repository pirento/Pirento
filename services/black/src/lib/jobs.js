// Pirento Black's timed work, run by every copy: documents out for signing are asked about hourly, each claimed by
// moving its `checkAt` first so one copy asks.
import {HOUR, runEvery} from '@pirento/shared/server';
import {Doc} from '../models/Doc.js';
import {checkSigning} from './docs.js';

export async function checkDocs(now = new Date()) {
  let n = 0;
  for (;;) {
    const doc = await Doc.findOneAndUpdate(
      {status: 'signing', checkAt: {$lte: now}},
      {$set: {checkAt: new Date(+now + HOUR)}},
      {new: true},
    );
    if (!doc) return n;
    await checkSigning(doc).catch((err) => console.error('black signing check', doc.no, err.message));
    n++;
  }
}

export function startJobs() {
  runEvery('black documents', HOUR, () => checkDocs());
}
