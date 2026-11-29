// How Pirento AI gets better while it works. Every chat answer and job is logged (logAi). Once a day one learning
// run reads what went wrong (answers rated down, refusals, errors, answers cut short) and asks the AI for lessons;
// the team's edits to AI drafts become example lessons. Lessons wait for a person to approve them, and only then
// reach the prompts: chat lessons join the knowledge block, a job's lessons its own notes. The model is never
// retrained; it is told, with each request, what the team has approved it should know.
import {cached} from '@pirento/shared/server';
import {config} from '../config.js';
import {AiLog} from '../models/AiLog.js';
import {Feedback} from '../models/Feedback.js';
import {LearnRun} from '../models/LearnRun.js';
import {Lesson} from '../models/Lesson.js';

const DAY = 86_400_000;
export const indiaDay = (d = new Date()) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** Keeps a record of one piece of work; a lost record never fails the work. */
export function logAi(row) {
  AiLog.create(row).catch((err) => console.error('ai log', err.message));
}

const approved = () =>
  cached('ai:lessons', 300, () => Lesson.find({status: 'approved'}).sort({updatedAt: -1}).limit(300).lean());

/** The approved lessons for one scope, as text for the prompt: rules first, then a few examples. */
export async function lessonsFor(scope) {
  const rows = (await approved()).filter((l) => l.scope === scope);
  if (!rows.length) return '';
  const notes = rows.filter((l) => l.type === 'note').slice(0, 40);
  const examples = rows.filter((l) => l.type === 'example').slice(0, 5);
  return [
    notes.length &&
      `Lessons the team approved (follow them):\n${notes.map((l) => `- ${l.title}: ${l.text}`).join('\n')}`,
    examples.length &&
      `Examples of answers the team wrote or approved:\n${examples
        .map((l) => `Request: ${l.input}\nGood answer: ${l.output}`)
        .join('\n---\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

const plain = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The team sent something other than the AI's draft: their version becomes a proposed example for that kind of
 * job. Nothing is kept when they sent the draft as it was. Returns the lesson, or null.
 */
export async function recordCorrection({scope, input, draft, final, by, userId}) {
  if (!draft || !final || plain(draft) === plain(final)) return null;
  return Lesson.create({
    scope,
    type: 'example',
    title: `Correction: ${String(input).replace(/\s+/g, ' ').slice(0, 110)}`,
    text: 'How the team answered this, after changing the AI draft.',
    input: String(input).slice(0, 3000),
    output: String(final).slice(0, 3000),
    why: `The AI drafted: ${String(draft).slice(0, 500)}`,
    source: 'correction',
    by,
    userId,
  });
}

/**
 * The day's learning run, once per day across every copy (a unique row per India date). Reads the last week's
 * evidence and saves the AI's suggested lessons as proposals. `ask` is runJob; returns the run, or null when another
 * copy already ran today or there was nothing to learn from.
 */
export async function runLearning(ask, now = new Date(), {force = false} = {}) {
  const day = indiaDay(now);
  if (force) await LearnRun.deleteOne({_id: day});
  try {
    await LearnRun.create({_id: day});
  } catch (err) {
    if (err.code === 11000) return null;
    throw err;
  }
  const since = new Date(now.getTime() - 7 * DAY);
  const [down, failures, existing] = await Promise.all([
    Feedback.find({rating: 'down', createdAt: {$gte: since}}, {question: 1, answer: 1, note: 1, product: 1})
      .sort({createdAt: -1})
      .limit(30)
      .lean(),
    AiLog.find({outcome: {$ne: 'ok'}, createdAt: {$gte: since}}, {kind: 1, outcome: 1, question: 1, error: 1})
      .sort({createdAt: -1})
      .limit(40)
      .lean(),
    Lesson.find({status: {$in: ['proposed', 'approved']}}, {title: 1}).lean(),
  ]);
  const looked = {notHelpful: down.length, failures: failures.length};
  if (!down.length && !failures.length) {
    await LearnRun.updateOne({_id: day}, {$set: {looked}});
    return null;
  }
  if (!config.enabled) {
    await LearnRun.updateOne({_id: day}, {$set: {looked, error: 'The AI is off'}});
    return null;
  }
  const out = await ask('learn', {
    notHelpful: down.map((d) => ({product: d.product, q: d.question, a: d.answer?.slice(0, 600), note: d.note})),
    failures: failures.map((f) => ({kind: f.kind, outcome: f.outcome, q: f.question?.slice(0, 300), error: f.error})),
    known: existing.map((l) => l.title),
  });
  const seen = new Set(existing.map((l) => plain(l.title)));
  const fresh = (out?.lessons ?? []).filter((l) => l.title && l.text && !seen.has(plain(l.title))).slice(0, 10);
  if (fresh.length) {
    await Lesson.insertMany(
      fresh.map((l) => ({
        scope: l.scope || 'chat',
        type: 'note',
        title: l.title.slice(0, 160),
        text: l.text.slice(0, 4000),
        why: l.why?.slice(0, 600),
        source: 'learning',
      })),
    );
  }
  return LearnRun.findByIdAndUpdate(day, {$set: {looked, proposed: fresh.length}}, {new: true}).lean();
}

/** Tries the day's run every hour; only the first try of the day across the copies does anything. */
export function startLearning(ask) {
  const run = () => runLearning(ask).catch((err) => console.error('ai learning', err.message));
  setTimeout(run, 5 * 60_000).unref();
  setInterval(run, 3_600_000).unref();
}
