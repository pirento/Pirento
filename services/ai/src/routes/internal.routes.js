// Internal routes: forgetting a deleted account, and the Pirento Intern jobs the learning service asks for.
import {Router} from 'express';
import {z} from 'zod';
import {ApiError, exportRoute, requireInternal, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Chat} from '../models/Chat.js';
import {Usage} from '../models/Usage.js';
import {Feedback} from '../models/Feedback.js';
import {Subscription} from '../models/Subscription.js';
import {Memory} from '../models/Memory.js';
import {Weekly} from '../models/Weekly.js';
import {AiLog} from '../models/AiLog.js';
import {Lesson} from '../models/Lesson.js';
import {JOBS, runJob} from '../lib/jobs.js';
import {allowanceOf, applyPlan, planFor} from '../lib/plans.js';
import {giveBack, takeOne} from '../lib/usage.js';
import {streamReply} from '../lib/claude.js';
import {knowledgeText} from '../lib/knowledge.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

/** The person's own records for their data download (auth's /auth/me/export). */
exportRoute(internalRoutes, (userId) => ({
  chats: Chat.find({userId}),
  memory: Memory.find({userId}),
  plans: Subscription.find({userId}),
  feedback: Feedback.find({userId}),
}));

internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  await Promise.all([
    Chat.deleteMany({userId}),
    Usage.deleteMany({userId}),
    Feedback.deleteMany({userId}),
    Subscription.deleteMany({userId}),
    Memory.deleteMany({userId}),
    Weekly.deleteMany({userId}),
    AiLog.deleteMany({userId}),
    Lesson.deleteMany({userId}),
  ]);
  res.json({data: {forgotten: true}});
});

/** One intern job ({input} is the job's facts). 503 without a key, 502 when Claude gave no usable answer. */
// /internal/jobs/:kind for every job; /internal/intern/:kind is the older name the learning service uses.
internalRoutes.post(
  ['/internal/jobs/:kind', '/internal/intern/:kind'],
  validate(
    z.object({
      input: z.record(z.string(), z.unknown()),
      attachments: z.array(z.record(z.string(), z.unknown())).max(5).default([]),
      // A job a person asked for themselves (asking their vault) counts against their daily allowance.
      userId: z.string().max(40).optional(),
    }),
  ),
  async (req, res) => {
    if (!Object.hasOwn(JOBS, req.params.kind)) throw new ApiError(404, 'NOT_FOUND', 'No such job');
    if (!config.enabled) throw new ApiError(503, 'AI_OFF', 'The AI is not set up');
    // Keep the input bounded: the learning service sends summaries, never whole histories.
    if (JSON.stringify(req.body.input).length > 40_000) throw new ApiError(400, 'TOO_LARGE', 'Input too large');
    const {userId} = req.body;
    if (userId && !(await takeOne(userId, (await allowanceOf(userId)).limit))) {
      throw new ApiError(429, 'DAILY_LIMIT', 'Your Pirento AI answers for today are used up');
    }
    const out = await runJob(req.params.kind, req.body.input, '', req.body.attachments).catch(async (err) => {
      if (userId) await giveBack(userId);
      throw err;
    });
    if (!out) {
      if (userId) await giveBack(userId);
      throw new ApiError(502, 'AI_NO_ANSWER', 'The AI gave no usable answer');
    }
    res.json({data: out});
  },
);

/**
 * One reply for a chat held outside the website (WhatsApp, from the support service): the same assistant, tools and
 * team notes as the site, for the person the number belongs to, or with no tools when it is on no account.
 * The caller keeps the conversation and its own daily limit. 503 when the AI is off; the caller falls back.
 */
internalRoutes.post(
  '/internal/chat-turn',
  validate(
    z.object({
      userId: z.string().max(40).optional(),
      email: z.string().max(200).optional(),
      channel: z.enum(['whatsapp']).default('whatsapp'),
      history: z
        .array(z.object({role: z.enum(['user', 'assistant']), content: z.string().min(1).max(4000)}))
        .min(1)
        .max(20),
    }),
  ),
  async (req, res) => {
    if (!config.enabled) throw new ApiError(503, 'AI_OFF', 'The AI is not set up');
    const {userId, email, channel, history} = req.body;
    const final = await streamReply(history, () => {}, {
      who: userId ? {userId, email} : undefined,
      noTools: !userId,
      channel,
      knowledge: await knowledgeText(),
    });
    const reply = final.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    if (!reply || final.stop_reason === 'refusal') throw new ApiError(502, 'AI_NO_ANSWER', 'No answer');
    res.json({data: {reply}});
  },
);

/**
 * A Pirento Pass gives this plan: `dry` only checks it may (on offer, no other plan running); otherwise it is
 * applied once per ref, for the pass's months. The orders service has already taken the money.
 */
internalRoutes.post(
  '/internal/plans/grant',
  validate(
    z.object({
      userId: z.string(),
      planId: z.string(),
      months: z.number().int().min(1).max(24),
      ref: z.string().min(5),
      dry: z.boolean().default(false),
    }),
  ),
  async (req, res) => {
    const {userId, planId, months, ref, dry} = req.body;
    const {plan} = await planFor(userId, planId);
    if (!dry) await applyPlan(userId, plan, ref, months);
    res.json({data: {ok: true, name: plan.name}});
  },
);
