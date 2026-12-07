// The other ways in: the staff door (staff ID + password), Google, and which methods this install offers.
import {Router} from 'express';
import {z} from 'zod';
import {TERMS_VERSION} from '@pirento/shared';
import jwt from 'jsonwebtoken';
import {ApiError, STAFF, jwtSecret, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {writeAudit} from '../lib/audit.js';
import {User} from '../models/User.js';
import {clearFailures, recordFailure, waitFor} from '../lib/backoff.js';
import {verifyGoogleIdToken} from '../lib/google.js';
import {verifyPassword} from '../lib/password.js';
import {issueSession} from '../lib/session.js';
import {checkCode, maskEmail, sendKeyedCode} from '../lib/otp.js';
import {staffLoginFailed} from '../lib/accountNotices.js';
import {phoneCodesOn} from '../lib/sms.js';

export const doorRoutes = Router();

export const STAFF_ID = /^[a-z0-9][a-z0-9._-]{2,39}$/;

/** What the sign-in page may offer. Mobile needs an SMS provider in production (SMS_WEBHOOK_URL). */
doorRoutes.get('/providers', (_req, res) => {
  res.json({
    data: {email: true, bharatId: true, password: true, google: config.googleClientId || null, mobile: phoneCodesOn()},
  });
});

doorRoutes.post(
  '/staff/login',
  validate(z.object({staffId: z.string().trim().toLowerCase().max(40), password: z.string().max(200)})),
  async (req, res) => {
    const {staffId, password} = req.body;
    const key = `staff:${staffId}`;
    const wait = await waitFor(key);
    if (wait) throw new ApiError(429, 'SLOW_DOWN', `Too many wrong tries. Wait ${Math.ceil(wait / 1000)} seconds.`);

    const user = STAFF_ID.test(staffId) ? await User.findOne({staffId}).select('+passwordHash') : null;
    // A right password on a non-staff account is still a refusal, worded exactly like a wrong one,
    // so this door never tells anyone which staff IDs exist or which are privileged.
    const ok = user && STAFF.includes(user.role) && (await verifyPassword(password, user.passwordHash));
    if (!ok) {
      await recordFailure(key);
      await writeAudit({
        actorId: '-',
        actorEmail: '-',
        action: 'auth.staff_login_failed',
        target: staffId.slice(0, 40) || '-',
        detail: req.ip ?? '',
      });
      staffLoginFailed(staffId.slice(0, 40) || '-').catch((err) => console.error('staff login alert', err.message));
      throw new ApiError(401, 'BAD_CREDENTIALS', 'Wrong staff ID or password');
    }
    await clearFailures(key);
    if (!config.staffTwoStep) return issueSession(res, user);
    // Second step: a code to the work email, so a leaked password alone never opens the admin.
    const sent = await sendKeyedCode(twoStepKey(user._id), {email: user.email}, 'Pirento Admin sign-in');
    const ticket = jwt.sign({sub: String(user._id), purpose: 'staff-two-step'}, jwtSecret(), {expiresIn: '10m'});
    res.json({data: {twoStep: true, ticket, to: maskEmail(user.email), ...(sent.devCode && {devCode: sent.devCode})}});
  },
);

const twoStepKey = (userId) => `staff-two-step:${userId}`;

/** The staff door's second step: the code from the work email, with the ticket the password step gave. */
doorRoutes.post(
  '/staff/login/code',
  validate(z.object({ticket: z.string().max(1000), code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code')})),
  async (req, res) => {
    let claims;
    try {
      claims = jwt.verify(req.body.ticket, jwtSecret());
    } catch {
      throw new ApiError(401, 'TICKET_EXPIRED', 'Start again with your staff ID and password');
    }
    if (claims.purpose !== 'staff-two-step') throw new ApiError(401, 'TICKET_EXPIRED', 'Start again');
    await checkCode(twoStepKey(claims.sub), req.body.code);
    const user = await User.findById(claims.sub);
    if (!user || !STAFF.includes(user.role)) throw new ApiError(401, 'BAD_CREDENTIALS', 'Wrong staff ID or password');
    await issueSession(res, user);
  },
);

doorRoutes.post(
  '/google',
  validate(z.object({idToken: z.string().min(20).max(4000), acceptTerms: z.literal(true).optional()})),
  async (req, res) => {
    if (!config.googleClientId) throw new ApiError(404, 'GOOGLE_OFF', 'Google sign-in is not set up');
    const profile = await verifyGoogleIdToken(req.body.idToken, config.googleClientId);
    // Same Google account → same Pirento account; otherwise the verified email links them.
    let user = (await User.findOne({googleId: profile.googleId})) ?? (await User.findOne({email: profile.email}));
    if (!user) {
      // A new account needs the terms accepted (the sign-up page sends it; the sign-in page does not).
      if (!req.body.acceptTerms) {
        throw new ApiError(
          404,
          'NO_ACCOUNT',
          'No Pirento account uses this Google account yet. Create an account to continue.',
        );
      }
      user = new User({
        email: profile.email,
        name: profile.name.slice(0, 80),
        role: 'customer',
        termsAcceptedAt: new Date(),
        termsVersion: TERMS_VERSION,
      });
    }
    user.googleId = profile.googleId;
    if (config.superadminEmails().includes(user.email)) user.role = 'superadmin';
    await user.save();
    await issueSession(res, user);
  },
);
