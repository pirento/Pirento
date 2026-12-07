// Keeping a session alive, and ending it.
import {Router} from 'express';
import {ApiError, notFound, requireAuth} from '@pirento/shared/server';
import {RefreshToken} from '../models/RefreshToken.js';
import {User} from '../models/User.js';
import {endAllSessions, issueSession, readRefreshCookie, setRefreshCookie, sha256} from '../lib/session.js';

export const sessionRoutes = Router();

sessionRoutes.post('/refresh', async (req, res) => {
  const raw = readRefreshCookie(req);
  // Delete on use: a stolen refresh token works at most once, and only until its owner refreshes.
  const old = raw && (await RefreshToken.findOneAndDelete({hash: sha256(raw), expiresAt: {$gt: new Date()}}));
  const user = old && (await User.findById(old.userId));
  if (!user) {
    setRefreshCookie(res, '', 0);
    throw new ApiError(401, 'UNAUTHORIZED', 'Sign in to continue');
  }
  await issueSession(res, user, old);
});

sessionRoutes.post('/logout', async (req, res) => {
  const raw = readRefreshCookie(req);
  if (raw) await RefreshToken.deleteOne({hash: sha256(raw)});
  setRefreshCookie(res, '', 0);
  res.json({data: {signedOut: true}});
});

/** Signs out every device, this one included: for a lost phone or a shared computer. */
sessionRoutes.post('/logout/everywhere', requireAuth, async (req, res) => {
  await endAllSessions(req.user.sub);
  setRefreshCookie(res, '', 0);
  res.json({data: {signedOut: true}});
});

/** The person's signed-in browsers (one per sign-in, kept through refreshes), this one marked. */
sessionRoutes.get('/me/sessions', requireAuth, async (req, res) => {
  const raw = readRefreshCookie(req);
  const mine = raw ? sha256(raw) : '';
  const rows = await RefreshToken.find({userId: req.user.sub, expiresAt: {$gt: new Date()}})
    .sort({lastAt: -1})
    .lean();
  res.json({
    data: rows.map((r) => ({
      id: r.sid ?? String(r._id),
      device: r.device ?? 'An app or browser',
      startedAt: r.startedAt,
      lastAt: r.lastAt,
      current: r.hash === mine,
    })),
  });
});

/** Ends one session: that browser is signed out at its next refresh (within 15 minutes). */
sessionRoutes.delete('/me/sessions/:id', requireAuth, async (req, res) => {
  const id = String(req.params.id);
  const {deletedCount} = await RefreshToken.deleteMany({
    userId: req.user.sub,
    $or: [{sid: id}, ...(/^[a-f\d]{24}$/.test(id) ? [{_id: id}] : [])],
  });
  if (!deletedCount) throw notFound('Session not found');
  res.json({data: {ended: true}});
});

/** The last 20 sign-ins: when and from which browser. */
sessionRoutes.get('/me/sign-ins', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.sub).select('+signIns').lean();
  res.json({data: [...(user?.signIns ?? [])].reverse()});
});
