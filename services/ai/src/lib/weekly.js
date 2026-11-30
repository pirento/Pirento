// The weekly note, every Sunday from 10:00 India time, for people who switched it on: their own account read
// across Pirento (each area's /internal/assistant, as the chat tool does), written by Pirento AI in one Message
// Batch (half price; no one waits for it), then sent as a notice (bell, email, WhatsApp if they opted in).
import Anthropic from '@anthropic-ai/sdk';
import {z} from 'zod';
import {HOUR, MINUTE, callService, indiaDay, notify, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {BatchRun, Weekly, WeekRun} from '../models/Weekly.js';
import {JOBS, buildJob} from './jobs.js';
import {logAi} from './learning.js';
import {modelFor} from './models.js';
import {readSettings} from '../models/Settings.js';

const client = config.enabled ? new Anthropic() : null;
const KIND = 'weeklySummary';

/** The Monday of this India week, as its key (one run per week). */
export function weekKey(now = new Date()) {
  const day = new Date(`${indiaDay(now)}T00:00:00Z`);
  return indiaDay(new Date(+day - ((day.getUTCDay() + 6) % 7) * 86_400_000 + 330 * 60_000));
}

/** Sunday from 10:00 India time. */
export const isSendTime = (now = new Date()) => {
  const india = new Date(+now + 330 * 60_000);
  return india.getUTCDay() === 0 && india.getUTCHours() >= 10;
};

/** One person's facts: every area's short summary (an area that fails is left out). */
async function factsOf(userId) {
  const facts = {};
  await Promise.all(
    Object.entries(config.areas).map(async ([area, url]) => {
      facts[area] = await callService(url, '/internal/assistant', {userId}).catch(() => undefined);
    }),
  );
  return facts;
}

/** A batch request: the job's own request, without what a batch cannot carry (streaming, fallbacks). */
export function batchParams(input, model) {
  const {betas: _b, fallbacks: _f, output_config, ...params} = buildJob(KIND, input, '', [], model);
  const {$schema: _s, ...schema} = z.toJSONSchema(JOBS[KIND].schema);
  return {...params, output_config: {effort: output_config.effort, format: {type: 'json_schema', schema}}};
}

/** Starts this week's batch once (WeekRun's unique id decides across copies). */
export async function startWeek(now = new Date()) {
  if (!client || !isSendTime(now)) return null;
  const week = weekKey(now);
  try {
    await WeekRun.create({_id: week});
  } catch (err) {
    if (err.code === 11000) return null; // another copy started it
    throw err;
  }
  const people = await Weekly.find({on: true}, {userId: 1, language: 1}).limit(10_000).lean();
  if (!people.length) return null;
  const model = modelFor(KIND, (await readSettings()).models);
  const requests = [];
  for (const p of people) {
    requests.push({
      custom_id: p.userId,
      params: batchParams({language: p.language, facts: await factsOf(p.userId)}, model),
    });
  }
  const batch = await client.messages.batches.create({requests});
  return BatchRun.create({batchId: batch.id, kind: KIND, week, count: requests.length});
}

const parse = (msg) => {
  try {
    const text = msg.content.find((b) => b.type === 'text')?.text ?? '';
    return JOBS[KIND].schema.parse(JSON.parse(text));
  } catch {
    return null;
  }
};

/** Collects finished batches: each note goes to its person once (the week is in the notice's key). */
export async function collect(now = new Date()) {
  if (!client) return 0;
  const runs = await BatchRun.find({status: 'running'}).limit(10);
  let sent = 0;
  for (const run of runs) {
    const claimed = await BatchRun.findOneAndUpdate(
      {_id: run._id, status: 'running', $or: [{lockUntil: null}, {lockUntil: {$lt: now}}]},
      {$set: {lockUntil: new Date(+now + 10 * MINUTE)}},
    );
    if (!claimed) continue;
    const batch = await client.messages.batches.retrieve(run.batchId);
    if (batch.processing_status !== 'ended') continue;
    for await (const r of await client.messages.batches.results(run.batchId)) {
      const ok = r.result.type === 'succeeded';
      const out = ok ? parse(r.result.message) : null;
      logAi({
        kind: KIND,
        userId: r.custom_id,
        outcome: out ? 'ok' : ok ? 'empty' : 'error',
        tokensIn: ok ? r.result.message.usage?.input_tokens : undefined,
        tokensOut: ok ? r.result.message.usage?.output_tokens : undefined,
        model: ok ? r.result.message.model : undefined,
        batch: true,
      });
      if (!out) continue;
      notify(r.custom_id, {
        event: 'ai.weekly',
        brand: 'Pirento AI',
        label: 'Your week',
        big: out.title.slice(0, 80),
        note: out.note.slice(0, 600),
        link: out.link.startsWith('/') ? out.link.slice(0, 300) : '/dashboard',
        once: `weekly-${r.custom_id}-${run.week}`,
      });
      sent += 1;
    }
    await BatchRun.updateOne({_id: run._id}, {$set: {status: 'done', doneAt: new Date()}});
  }
  return sent;
}

export function startWeekly() {
  runEvery('weekly notes', HOUR, () => startWeek());
  runEvery('weekly batches', 10 * MINUTE, () => collect());
}
