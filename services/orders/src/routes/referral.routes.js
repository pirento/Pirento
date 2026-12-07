// Customer referral: the signed-in person's invite code and the codes they earned (rules in lib/referral.js).
import {Router} from 'express';
import {requireAuth} from '@pirento/shared/server';
import {referralOf} from '../lib/referral.js';

export const referralRoutes = Router();

referralRoutes.get('/referral/me', requireAuth, async (req, res) => {
  res.json({data: await referralOf(req.user.sub)});
});
