// Admin → Pirento AI: usage at a glance, the switch and free allowance and paid plans (superadmin), the knowledge
// base the assistant answers from, answers people rated, reply drafts for the support desk, and Learning: how the AI
// does on each kind of work and the lessons it learned, for the team to approve.
import {EvalCase, EvalRun} from '../models/Eval.js';
import {HAIKU, modelFor} from '../lib/models.js';
import {costRows, totalsBy} from '../lib/costs.js';
import {Router} from 'express';
import {z} from 'zod';
import {
  ACCESS,
  ApiError,
  audit,
  badInput,
  cached,
  indiaDay,
  isId,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {Chat} from '../models/Chat.js';
import {Feedback} from '../models/Feedback.js';
import {Knowledge} from '../models/Knowledge.js';
import {Plan} from '../models/Plan.js';
import {Settings, readSettings} from '../models/Settings.js';
import {Subscription} from '../models/Subscription.js';
import {Usage} from '../models/Usage.js';
import {knowledgeText} from '../lib/knowledge.js';
import {JOBS, runJob} from '../lib/jobs.js';
import {recordCorrection, runLearning} from '../lib/learning.js';
import {AiLog} from '../models/AiLog.js';
import {LearnRun} from '../models/LearnRun.js';
import {Lesson} from '../models/Lesson.js';
import {today} from '../lib/usage.js';

export const staffRoutes = Router();
const staff = Router();
staff.use(requireAuth, requireRole(...ACCESS.ai));
staffRoutes.use('/staff/ai', staff);
const superadmin = requireRole(...ACCESS.catalog);

staff.get('/overview', async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [settings, todays, chats30, ratings, subscribers] = await Promise.all([
    readSettings(),
    Usage.aggregate([{$match: {day: today()}}, {$group: {_id: null, messages: {$sum: '$n'}, people: {$sum: 1}}}]),
    Chat.countDocuments({updatedAt: {$gte: since}}),
    Feedback.aggregate([{$match: {createdAt: {$gte: since}}}, {$group: {_id: '$rating', n: {$sum: 1}}}]),
    Subscription.countDocuments({until: {$gt: new Date()}}),
  ]);
  const rated = Object.fromEntries(ratings.map((r) => [r._id, r.n]));
  res.json({
    data: {
      keySet: config.enabled,
      on: settings.on,
      freeDailyLimit: settings.freeDailyLimit,
      webSearch: settings.webSearch !== false,
      models: settings.models ?? {},
      dailyBudgetInr: settings.dailyBudgetInr ?? 0,
      jobs: Object.keys(JOBS).map((kind) => ({
        kind,
        model: modelFor(kind, settings.models) === HAIKU ? 'haiku' : 'opus',
      })),
      messagesToday: todays[0]?.messages ?? 0,
      peopleToday: todays[0]?.people ?? 0,
      chats30: chats30,
      up30: rated.up ?? 0,
      down30: rated.down ?? 0,
      subscribers,
    },
  });
});

staff.put(
  '/settings',
  superadmin,
  validate(
    z.object({
      on: z.boolean(),
      freeDailyLimit: z.number().int().min(0).max(1000),
      webSearch: z.boolean().default(true),
      models: z.record(z.string(), z.enum(['opus', 'haiku'])).optional(), // job kind → model (lib/models.js)
      dailyBudgetInr: z.number().int().min(0).max(10_000_000).optional(),
    }),
  ),
  async (req, res) => {
    const doc = await Settings.findByIdAndUpdate('ai', {$set: req.body}, {upsert: true, new: true});
    audit(req, 'ai.settings', req.body.on ? 'on' : 'off', `free ${req.body.freeDailyLimit}/day`);
    res.json({data: doc});
  },
);

const planBody = z.object({
  name: z.string().trim().min(2).max(40),
  price: z.number().int().min(100).max(10_000_000), // paise
  dailyLimit: z.number().int().min(1).max(1000),
  months: z.number().int().min(1).max(24),
  active: z.boolean().default(true),
});

staff.get('/plans', async (_req, res) => res.json({data: await Plan.find().sort({price: 1})}));

staff.post('/plans', superadmin, validate(planBody), async (req, res) => {
  const doc = await Plan.create({...req.body, createdBy: req.user.email});
  audit(req, 'ai.plan.create', doc.name, `₹${doc.price / 100}`);
  res.status(201).json({data: doc});
});

// A plan's changes apply to new purchases only: what someone bought is copied onto their subscription.
staff.patch('/plans/:id', superadmin, validate(planBody), async (req, res) => {
  const doc = isId(req.params.id) && (await Plan.findByIdAndUpdate(req.params.id, {$set: req.body}, {new: true}));
  if (!doc) throw notFound('Plan not found');
  audit(req, 'ai.plan.update', doc.name, doc.active ? `₹${doc.price / 100}` : 'off sale');
  res.json({data: doc});
});

const knowledgeBody = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(20, 'Write the note').max(4000),
  product: z.string().trim().max(30).default(''),
  published: z.boolean(),
});

staff.get('/knowledge', async (_req, res) => {
  res.json({data: await Knowledge.find().sort({published: -1, updatedAt: -1}).limit(500)});
});

staff.post('/knowledge', validate(knowledgeBody), async (req, res) => {
  const doc = await Knowledge.create({...req.body, updatedBy: req.user.email});
  audit(req, 'ai.knowledge.create', doc.title);
  res.status(201).json({data: doc});
});

staff.put('/knowledge/:id', validate(knowledgeBody), async (req, res) => {
  const doc =
    isId(req.params.id) &&
    (await Knowledge.findByIdAndUpdate(req.params.id, {$set: {...req.body, updatedBy: req.user.email}}, {new: true}));
  if (!doc) throw notFound('Note not found');
  audit(req, 'ai.knowledge.update', doc.title, doc.published ? 'published' : 'draft');
  res.json({data: doc});
});

staff.delete('/knowledge/:id', async (req, res) => {
  const doc = isId(req.params.id) && (await Knowledge.findByIdAndDelete(req.params.id));
  if (!doc) throw notFound('Note not found');
  audit(req, 'ai.knowledge.delete', doc.title);
  res.json({data: {deleted: true}});
});

staff.get('/feedback', async (req, res) => {
  const filter = ['up', 'down'].includes(req.query.rating) ? {rating: req.query.rating} : {};
  res.json({data: await Feedback.find(filter, {userId: 0}).sort({createdAt: -1}).limit(200)});
});

/** A draft reply for a support ticket, from the conversation and the knowledge base. Staff edit it before sending. */
staffRoutes.post(
  '/staff/ai/draft-reply',
  requireAuth,
  requireRole(...ACCESS.support),
  validate(
    z.object({
      subject: z.string().max(200),
      product: z.string().max(30).default(''),
      messages: z
        .array(z.object({from: z.enum(['customer', 'team']), body: z.string().max(4000)}))
        .min(1)
        .max(30),
    }),
  ),
  async (req, res) => {
    if (!config.enabled) throw new ApiError(503, 'AI_UNAVAILABLE', 'Pirento AI is not switched on yet');
    const draft = await runJob('ticketReply', req.body, await knowledgeText());
    if (!draft) throw new ApiError(502, 'AI_NO_ANSWER', 'The AI gave no usable draft. Write the reply yourself.');
    res.json({data: draft});
  },
);

/**
 * What people ask about lately, grouped into themes, and where the assistant falls short (thumbs down), from the
 * last 200 questions without any account. Made by the AI at most once an hour.
 */
staff.post('/insights', async (_req, res) => {
  if (!config.enabled) throw new ApiError(503, 'AI_UNAVAILABLE', 'Pirento AI is not switched on yet');
  const data = await cached('ai:insights', 3600, async () => {
    const [chats, down] = await Promise.all([
      Chat.find({updatedAt: {$gte: new Date(Date.now() - 14 * 86_400_000)}}, {messages: 1, product: 1})
        .sort({updatedAt: -1})
        .limit(200)
        .lean(),
      Feedback.find({rating: 'down'}, {question: 1, answer: 1}).sort({createdAt: -1}).limit(40).lean(),
    ]);
    const questions = chats
      .map((c) => ({product: c.product, q: c.messages.find((m) => m.role === 'user')?.content?.slice(0, 300)}))
      .filter((x) => x.q);
    return (
      (await runJob('insights', {
        questions,
        notHelpful: down.map((d) => ({q: d.question, a: d.answer.slice(0, 400)})),
      })) ?? null
    );
  });
  if (!data) throw new ApiError(502, 'AI_NO_ANSWER', 'The AI gave no summary. Try again later.');
  res.json({data});
});

// ── Learning: how Pirento AI does, and the lessons it learned ───────────

/** Each kind of work over the last 30 days (how often, how it ended, how fast), the ratings, and the lessons. */
staff.get('/learning', async (req, res) => {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const status = ['proposed', 'approved', 'rejected', 'retired'].includes(req.query.status)
    ? req.query.status
    : 'proposed';
  const [work, ratings, lessons, counts, runs] = await Promise.all([
    AiLog.aggregate([
      {$match: {createdAt: {$gte: since}}},
      {
        $group: {
          _id: '$kind',
          total: {$sum: 1},
          ok: {$sum: {$cond: [{$eq: ['$outcome', 'ok']}, 1, 0]}},
          ms: {$avg: '$ms'},
          tokens: {$sum: {$add: [{$ifNull: ['$tokensIn', 0]}, {$ifNull: ['$tokensOut', 0]}]}},
        },
      },
      {$sort: {total: -1}},
    ]),
    Feedback.aggregate([{$match: {createdAt: {$gte: since}}}, {$group: {_id: '$rating', n: {$sum: 1}}}]),
    Lesson.find({status}, {userId: 0}).sort({createdAt: -1}).limit(100).lean(),
    Lesson.aggregate([{$group: {_id: '$status', n: {$sum: 1}}}]),
    LearnRun.find().sort({_id: -1}).limit(7).lean(),
  ]);
  res.json({
    data: {
      work: work.map((w) => ({kind: w._id, total: w.total, ok: w.ok, ms: Math.round(w.ms ?? 0), tokens: w.tokens})),
      ratings: Object.fromEntries(ratings.map((r) => [r._id, r.n])),
      lessons,
      counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
      runs,
      scopes: ['chat', ...Object.keys(JOBS).filter((k) => k !== 'learn')],
    },
  });
});

/** Runs today's learning now (again, if it already ran). */
staff.post('/learning/run', async (req, res) => {
  if (!config.enabled) throw new ApiError(503, 'AI_UNAVAILABLE', 'Pirento AI is not switched on yet');
  const run = await runLearning(runJob, new Date(), {force: true});
  audit(req, 'ai.learning.run', indiaDay(), String(run?.proposed ?? 0));
  res.json({data: run});
});

const lessonBody = z.object({
  scope: z.string().trim().min(1).max(40),
  type: z.enum(['note', 'example']),
  title: z.string().trim().min(3).max(160),
  text: z.string().trim().max(4000).default(''),
  input: z.string().trim().max(3000).default(''),
  output: z.string().trim().max(3000).default(''),
});

/** A lesson written by the team: approved at once. */
staff.post('/learning', validate(lessonBody), async (req, res) => {
  const lesson = await Lesson.create({
    ...req.body,
    source: 'staff',
    status: 'approved',
    by: req.user.email,
    decidedBy: req.user.email,
    decidedAt: new Date(),
  });
  audit(req, 'ai.lesson.add', lesson.title);
  res.status(201).json({data: lesson});
});

/** Approve, reject or retire a lesson, editing its words on the way. */
staff.patch(
  '/learning/:id',
  validate(lessonBody.partial().extend({status: z.enum(['approved', 'rejected', 'retired'])})),
  async (req, res) => {
    const lesson = isId(req.params.id) && (await Lesson.findById(req.params.id));
    if (!lesson) throw notFound('No such lesson');
    lesson.set({...req.body, decidedBy: req.user.email, decidedAt: new Date()});
    await lesson.save();
    audit(req, `ai.lesson.${req.body.status}`, lesson.title);
    res.json({data: lesson});
  },
);

/**
 * The team sent a reply after asking Pirento AI for a draft: when they changed it, their version is kept as a
 * proposed example, so drafts learn from the team. Support and WhatsApp replies call this.
 */
staffRoutes.post(
  '/staff/ai/learning/correction',
  requireAuth,
  requireRole(...ACCESS.support),
  validate(
    z.object({
      scope: z.enum(['ticketReply']),
      input: z.string().max(3000),
      draft: z.string().max(4000),
      final: z.string().max(4000),
      userId: z.string().max(40).optional(),
    }),
  ),
  async (req, res) => {
    const lesson = await recordCorrection({...req.body, by: req.user.email});
    res.json({data: {kept: Boolean(lesson)}});
  },
);

// ── Costs ──

/** Estimated spend from the logged tokens: by day, by kind of work and by model, for the last `days`. */
staff.get('/costs', async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const rows = await costRows(new Date(Date.now() - days * 86_400_000));
  const total = rows.reduce((n, r) => n + r.inr, 0);
  res.json({
    data: {
      days,
      totalInr: total,
      byDay: totalsBy(rows, 'day'),
      byKind: totalsBy(rows, 'kind'),
      byModel: totalsBy(rows, 'model'),
      budgetInr: (await readSettings()).dailyBudgetInr ?? 0,
      note: 'Estimated from tokens at list prices; Anthropic’s invoice is the real figure.',
    },
  });
});

// ── Evals: the team's test cases for each job, run before changing a prompt, model or lesson ──

const MAX_CASES = 30;

staff.get('/evals', async (req, res) => {
  const kind = String(req.query.kind ?? '');
  const [cases, runs] = await Promise.all([
    EvalCase.find(kind ? {kind} : {})
      .sort({createdAt: -1})
      .limit(200)
      .lean(),
    EvalRun.find(kind ? {kind} : {})
      .sort({createdAt: -1})
      .limit(20)
      .lean(),
  ]);
  res.json({data: {kinds: Object.keys(JOBS).filter((k) => k !== 'evalJudge'), cases, runs}});
});

staff.post(
  '/evals',
  validate(
    z.object({
      kind: z.string().max(40),
      title: z.string().trim().min(3).max(120),
      input: z.record(z.string(), z.unknown()),
      rubric: z.string().trim().min(10).max(2000),
    }),
  ),
  async (req, res) => {
    if (!Object.hasOwn(JOBS, req.body.kind) || req.body.kind === 'evalJudge') throw badInput('Choose a job');
    if (JSON.stringify(req.body.input).length > 20_000) throw badInput('Keep the input under 20,000 characters');
    if ((await EvalCase.countDocuments({kind: req.body.kind})) >= MAX_CASES) {
      throw badInput(`Up to ${MAX_CASES} cases a job`);
    }
    const c = await EvalCase.create({...req.body, createdBy: req.user.email});
    audit(req, 'ai.eval.add', req.body.kind, req.body.title);
    res.status(201).json({data: c});
  },
);

staff.delete('/evals/:id', async (req, res) => {
  const c = isId(req.params.id) && (await EvalCase.findByIdAndDelete(req.params.id));
  if (!c) throw notFound('No such case');
  audit(req, 'ai.eval.remove', c.kind, c.title);
  res.json({data: {deleted: true}});
});

/** Runs every case of one job, then Pirento AI grades each answer against its rubric. Costs real tokens. */
staff.post('/evals/:kind/run', superadmin, async (req, res) => {
  const kind = String(req.params.kind);
  if (!Object.hasOwn(JOBS, kind) || kind === 'evalJudge') throw notFound('No such job');
  if (!config.enabled) throw new ApiError(503, 'AI_OFF', 'The AI is not set up');
  const cases = await EvalCase.find({kind}).limit(MAX_CASES).lean();
  if (!cases.length) throw badInput('Add a case first');
  const results = [];
  for (const c of cases) {
    const out = await runJob(kind, c.input).catch(() => null);
    const grade = out
      ? await runJob('evalJudge', {input: c.input, output: out, rubric: c.rubric}).catch(() => null)
      : null;
    results.push({
      caseId: String(c._id),
      title: c.title,
      pass: Boolean(grade?.pass),
      score: grade ? Math.max(0, Math.min(10, Math.round(grade.score))) : 0,
      why: out ? (grade?.why ?? 'Could not grade') : 'The job gave no answer',
    });
  }
  const run = await EvalRun.create({
    kind,
    model: modelFor(kind, (await readSettings()).models),
    by: req.user.email,
    results,
    passed: results.filter((r) => r.pass).length,
    total: results.length,
  });
  audit(req, 'ai.eval.run', kind, `${run.passed}/${run.total}`);
  res.status(201).json({data: run});
});
