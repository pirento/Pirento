// Staff: find people (support, finance, superadmin); change roles and suspend (superadmin only).
import {Router} from 'express';
import jwt from 'jsonwebtoken';
import {z} from 'zod';
import {
  ACCESS,
  ApiError,
  callService,
  STAFF,
  conflict,
  isId,
  jwtSecret,
  notFound,
  requireAuth,
  requireRole,
  validate,
} from '@pirento/shared/server';
import {PRODUCTS} from '@pirento/shared';
import {config} from '../config.js';
import {AuditLog} from '../models/AuditLog.js';
import {WebhookLog} from '../models/WebhookLog.js';
import {auditCsv, checkAudit, writeAudit} from '../lib/audit.js';
import {ROLES, User} from '../models/User.js';
import {endAllSessions} from '../lib/session.js';
import {MIN_PASSWORD, hashPassword} from '../lib/password.js';
import {STAFF_ID} from './door.routes.js';
import {forgetUser} from '../lib/forget.js';
import {Notice} from '../models/Notice.js';
import {DeletionRequest} from '../models/DeletionRequest.js';
import {deletionDone, deletionNotice, passwordChanged, staffChanged} from '../lib/accountNotices.js';

export const adminRoutes = Router();
adminRoutes.use('/admin', requireAuth);
const superOnly = requireRole('superadmin');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DAY = 86_400_000;

/** Active customers matching an email or name, for booking an order on someone's behalf. Ten at most, few fields. */
adminRoutes.get('/admin/customers', requireRole(...ACCESS.booking), async (req, res) => {
  const q = String(req.query.q ?? '')
    .trim()
    .slice(0, 80);
  if (q.length < 3) return res.json({data: []});
  const match = {$regex: escapeRegex(q), $options: 'i'};
  const people = await User.find(
    {role: 'customer', suspended: {$ne: true}, $or: [{email: match}, {name: match}]},
    {email: 1, name: 1},
  ).limit(10);
  res.json({data: people});
});

adminRoutes.get('/admin/users', requireRole(...ACCESS.users), async (req, res) => {
  const q = String(req.query.q ?? '')
    .trim()
    .slice(0, 80);
  const filter = q
    ? {$or: [{email: {$regex: escapeRegex(q), $options: 'i'}}, {name: {$regex: escapeRegex(q), $options: 'i'}}]}
    : {};
  if (ROLES.includes(req.query.role)) filter.role = req.query.role;
  const [users, total, staff] = await Promise.all([
    User.find(filter).sort({createdAt: -1}).limit(100),
    User.estimatedDocumentCount(),
    User.countDocuments({role: {$ne: 'customer'}}),
  ]);
  res.json({data: {users, total, staff}});
});

adminRoutes.get('/admin/users/:id', requireRole(...ACCESS.users), async (req, res) => {
  const user = isId(req.params.id) && (await User.findById(req.params.id).select('+staffNotes +tags'));
  if (!user) throw notFound('Account not found');
  res.json({data: user});
});

/**
 * The account across Pirento for the team: each product's short summary (the same `/internal/assistant` Pirento AI
 * reads for the person: counts, states and dates, never sealed contents). A product that does not answer says so.
 */
adminRoutes.get('/admin/users/:id/overview', requireRole(...ACCESS.users), async (req, res) => {
  if (!isId(req.params.id) || !(await User.exists({_id: req.params.id}))) throw notFound('Account not found');
  const parts = await Promise.all(
    config.overviewUrls().map(([name, url]) =>
      callService(url, '/internal/assistant', {userId: req.params.id}, {timeoutMs: 4000}).then(
        (data) => [name, data],
        () => [name, null],
      ),
    ),
  );
  res.json({data: Object.fromEntries(parts)});
});

/**
 * Support sees a customer's own pages as they do: a 15-minute token for that customer marked `viewAs`, which every
 * service accepts only to read (requireAuth). It cannot refresh, and each one is in the audit trail.
 */
adminRoutes.post(
  '/admin/users/:id/view',
  requireRole(...ACCESS.users),
  validate(z.object({reason: z.string().trim().min(3).max(200)})),
  async (req, res) => {
    const user = isId(req.params.id) && (await User.findById(req.params.id));
    if (!user) throw notFound('Account not found');
    if (user.role !== 'customer') throw new ApiError(403, 'NOT_CUSTOMER', 'Only customer accounts can be viewed');
    const claims = {sub: String(user._id), email: user.email, role: 'customer', viewAs: req.user.sub};
    const token = jwt.sign(claims, jwtSecret(), {expiresIn: '15m'});
    await writeAudit({
      actorId: req.user.sub,
      actorEmail: req.user.email,
      action: 'user.view-as',
      target: user.email,
      detail: req.body.reason,
    });
    res.json({data: {token, user}});
  },
);

/** A note from the team on this account: kept with who wrote it and when, newest last, at most 100. */
adminRoutes.post(
  '/admin/users/:id/notes',
  requireRole(...ACCESS.users),
  validate(z.object({text: z.string().trim().min(2).max(1000)})),
  async (req, res) => {
    const note = {text: req.body.text, by: req.user.email, at: new Date()};
    const user =
      isId(req.params.id) &&
      (await User.findByIdAndUpdate(
        req.params.id,
        {$push: {staffNotes: {$each: [note], $slice: -100}}},
        {new: true, projection: {staffNotes: 1, email: 1}},
      ));
    if (!user) throw notFound('Account not found');
    await log(req, 'account.note', user, req.body.text.slice(0, 120));
    res.status(201).json({data: user.staffNotes});
  },
);

/** The account's tags (VIP, business, check payments …): short words the team filters and reads by. */
adminRoutes.put(
  '/admin/users/:id/tags',
  requireRole(...ACCESS.users),
  validate(
    z.object({
      tags: z
        .array(
          z
            .string()
            .trim()
            .toLowerCase()
            .regex(/^[a-z0-9 -]{2,24}$/),
        )
        .max(10),
    }),
  ),
  async (req, res) => {
    const tags = [...new Set(req.body.tags)];
    const user =
      isId(req.params.id) &&
      (await User.findByIdAndUpdate(req.params.id, {$set: {tags}}, {new: true, projection: {tags: 1, email: 1}}));
    if (!user) throw notFound('Account not found');
    await log(req, 'account.tags', user, tags.join(', ') || 'none');
    res.json({data: user.tags});
  },
);

/** Sign-ups per day for the last 30 days, for the overview chart. */
adminRoutes.get('/admin/stats', requireRole(...ACCESS.users), async (_req, res) => {
  const since = new Date(Date.now() - 30 * DAY);
  const [total, perDay] = await Promise.all([
    User.estimatedDocumentCount(),
    User.aggregate([
      {$match: {createdAt: {$gte: since}}},
      {$group: {_id: {$dateToString: {format: '%Y-%m-%d', date: '$createdAt'}}, count: {$sum: 1}}},
      {$sort: {_id: 1}},
    ]),
  ]);
  res.json({data: {total, signups: perDay.map((d) => ({day: d._id, count: d.count}))}});
});

/** Everyone on the team, for assigning work. Any staff role may read it. */
adminRoutes.get('/admin/team', requireRole(...STAFF), async (_req, res) => {
  const team = await User.find(
    {role: {$in: STAFF}},
    {email: 1, name: 1, role: 1, products: 1, suspended: 1, staffId: 1},
  ).sort({
    email: 1,
  });
  res.json({data: team});
});

/** Loads someone else's account for a superadmin change, with the guards every change shares. */
async function targetOf(req) {
  if (req.params.id === req.user.sub) throw new ApiError(400, 'SELF', 'You cannot change your own account here');
  const user = isId(req.params.id) && (await User.findById(req.params.id));
  if (!user) throw notFound('Account not found');
  if (config.superadminEmails().includes(user.email)) {
    throw new ApiError(400, 'BOOTSTRAP', 'This superadmin is set in SUPERADMIN_EMAILS; remove it there first');
  }
  return user;
}

const log = (req, action, user, detail) =>
  writeAudit({actorId: req.user.sub, actorEmail: req.user.email, action, target: user.email, detail});

adminRoutes.patch('/admin/users/:id/role', superOnly, validate(z.object({role: z.enum(ROLES)})), async (req, res) => {
  const user = await targetOf(req);
  const from = user.role;
  user.role = req.body.role;
  await user.save();
  // Their current access token still says the old role; ending their sessions
  // means the new role applies within one token lifetime (15 minutes).
  await endAllSessions(user._id);
  await log(req, 'role.change', user, `${from} → ${user.role}`);
  staffChanged(req.user.email, user, `Role ${from} → ${user.role}`);
  res.json({data: user});
});

adminRoutes.patch(
  '/admin/users/:id/products',
  superOnly,
  validate(z.object({products: z.array(z.enum(PRODUCTS.map((p) => p.slug))).max(10)})),
  async (req, res) => {
    const user = await targetOf(req);
    user.products = req.body.products;
    await user.save();
    await endAllSessions(user._id); // the scope is in their token
    await log(req, 'role.products', user, req.body.products.join(', ') || 'all products');
    res.json({data: user});
  },
);

adminRoutes.patch(
  '/admin/users/:id/suspend',
  superOnly,
  validate(z.object({suspended: z.boolean(), reason: z.string().trim().max(200).default('')})),
  async (req, res) => {
    const user = await targetOf(req);
    user.suspended = req.body.suspended;
    await user.save();
    if (user.suspended) await endAllSessions(user._id);
    await log(req, user.suspended ? 'account.suspend' : 'account.restore', user, req.body.reason);
    res.json({data: user});
  },
);

const escape = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const day = (v, end) => {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) && new Date(`${v}T${end ? '23:59:59.999' : '00:00:00'}+05:30`);
  return d && !Number.isNaN(d.getTime()) ? d : null;
};
/** The audit filter from the query: who (email part), action (start of it), on what (part), India dates, older than. */
function auditFilter(q) {
  const f = {};
  const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 80) : '');
  if (text(q.who)) f.actorEmail = {$regex: escape(text(q.who)), $options: 'i'};
  if (text(q.action)) f.action = {$regex: `^${escape(text(q.action))}`};
  if (text(q.target)) f.target = {$regex: escape(text(q.target)), $options: 'i'};
  const from = day(q.from);
  const to = day(q.to, true);
  if (from || to) f.createdAt = {...(from && {$gte: from}), ...(to && {$lte: to})};
  if (isId(q.before)) f._id = {$lt: q.before};
  return f;
}

// Newest first, 100 a page; `before` (the last row's id) gives the next older page.
adminRoutes.get('/admin/audit', requireRole(...ACCESS.audit), async (req, res) => {
  const rows = await AuditLog.find(auditFilter(req.query)).sort({_id: -1}).limit(101);
  res.json({data: {items: rows.slice(0, 100), more: rows.length > 100}});
});

adminRoutes.get('/admin/audit.csv', requireRole(...ACCESS.audit), async (req, res) => {
  // shortcut: at most 20,000 rows per file, narrow the dates for more.
  const rows = await AuditLog.find(auditFilter(req.query)).sort({_id: -1}).limit(20_000).lean();
  res.set({
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': 'attachment; filename="pirento-audit.csv"',
  });
  res.send(auditCsv(rows));
});

/** Walks the whole chain: whether any row was changed or taken out since it was written. */
adminRoutes.get('/admin/audit/check', requireRole(...ACCESS.audit), async (req, res) => {
  res.json({data: await checkAudit()});
});

// Admin → System → Webhooks: the last 14 days, newest first, by service, failed only (not 2xx), paged by `before`.
adminRoutes.get('/admin/webhooks', requireRole(...ACCESS.system), async (req, res) => {
  const {service, failed, before} = req.query;
  const filter = {
    ...(typeof service === 'string' && service && {service}),
    ...(failed === '1' && {$or: [{status: {$lt: 200}}, {status: {$gte: 300}}]}),
    ...(isId(before) && {_id: {$lt: before}}),
  };
  res.json({data: await WebhookLog.find(filter).sort({_id: -1}).limit(50).lean()});
});

adminRoutes.get('/admin/deletions', requireRole(...ACCESS.accounts), async (req, res) => {
  const status = ['requested', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'requested';
  res.json({data: await DeletionRequest.find({status}).sort({createdAt: 1}).limit(200)});
});

adminRoutes.patch(
  '/admin/deletions/:id',
  requireRole(...ACCESS.accounts),
  validate(z.object({decision: z.enum(['approve', 'reject']), answer: z.string().trim().max(300).default('')})),
  async (req, res) => {
    const doc = isId(req.params.id) && (await DeletionRequest.findById(req.params.id));
    if (!doc || doc.status !== 'requested') throw notFound('No open request with that id');
    if (req.body.decision === 'reject' && !req.body.answer) throw new ApiError(400, 'BAD_INPUT', 'Tell them why');
    // Checked before claiming: a superadmin set in SUPERADMIN_EMAILS (or yourself) cannot be deleted here.
    const target = req.body.decision === 'approve' ? await targetOf({...req, params: {id: doc.userId}}) : null;
    // Claimed first, conditional on 'requested': a second click, a reject at the same moment, or the customer
    // withdrawing it all lose here, so the account is forgotten at most once and only when approved.
    const done = await DeletionRequest.findOneAndUpdate(
      {_id: doc._id, status: 'requested'},
      {
        $set: {
          status: req.body.decision === 'approve' ? 'approved' : 'rejected',
          answer: req.body.answer || undefined,
          decidedBy: req.user.email,
          decidedAt: new Date(),
        },
      },
      {new: true},
    );
    if (!done) throw conflict('CHANGED', 'This request was already decided or withdrawn');
    if (target) {
      try {
        await forgetUser(target);
      } catch (err) {
        // Nothing was forgotten for sure: open the request again so it can be retried.
        await DeletionRequest.updateOne(
          {_id: doc._id},
          {$set: {status: 'requested'}, $unset: {decidedBy: 1, decidedAt: 1}},
        );
        throw err;
      }
    }
    await writeAudit({
      actorId: req.user.sub,
      actorEmail: req.user.email,
      action: `account.delete.${req.body.decision}`,
      target: doc.email,
      detail: req.body.answer,
    });
    await Notice.deleteMany({key: `deletion-${doc._id}`}); // decided: out of the team's bells
    if (target) deletionDone(doc.email);
    else {
      const user = await User.findById(doc.userId);
      if (user) deletionNotice(user, 'rejected', req.body.answer);
    }
    res.json({data: done});
  },
);

const password = z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`).max(200);

/**
 * A superadmin issues a staff sign-in: a staff ID and a first password, on a new
 * account or on an existing one with that email. The person can change the password later.
 */
adminRoutes.post(
  '/admin/staff',
  superOnly,
  validate(
    z.object({
      staffId: z.string().trim().toLowerCase().regex(STAFF_ID, '3 to 40 letters, digits, dots, dashes or underscores'),
      email: z.email().trim().toLowerCase(),
      name: z.string().trim().max(80).default(''),
      role: z.enum(STAFF),
      password,
    }),
  ),
  async (req, res) => {
    const {staffId, email, name, role} = req.body;
    if (await User.exists({staffId})) throw new ApiError(409, 'TAKEN', 'That staff ID is already in use');
    const user = (await User.findOne({email})) ?? new User({email, name});
    if (user.staffId) throw new ApiError(409, 'HAS_STAFF_ID', `This account already signs in as ${user.staffId}`);
    Object.assign(user, {staffId, role, passwordHash: await hashPassword(req.body.password)});
    if (name && !user.name) user.name = name;
    await user.save();
    await endAllSessions(user._id); // a changed role must not ride on an old token
    await log(req, 'staff.create', user, `${staffId} · ${role}`);
    staffChanged(req.user.email, user, 'New staff member');
    res.status(201).json({data: user});
  },
);

/** A superadmin sets a new password for someone who forgot theirs. */
adminRoutes.patch('/admin/users/:id/password', superOnly, validate(z.object({password})), async (req, res) => {
  const user = await targetOf(req);
  if (!user.staffId) throw new ApiError(400, 'NO_STAFF_ID', 'This account has no staff ID');
  user.passwordHash = await hashPassword(req.body.password);
  await user.save();
  await endAllSessions(user._id);
  await log(req, 'staff.password_reset', user, user.staffId);
  passwordChanged(user);
  res.json({data: {reset: true}});
});
