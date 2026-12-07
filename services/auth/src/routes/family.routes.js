// Family: invite by mobile, accept or turn down, see members' Bharat ID status and send them wallet money.
// A member shares only their name, masked mobile and whether their Bharat ID is issued, and only once they accept.
import {Router} from 'express';
import {z} from 'zod';
import {FAMILY, maskPhone, toPhone} from '@pirento/shared';
import {
  ApiError,
  badInput,
  callService,
  conflict,
  createWithin,
  isId,
  notFound,
  notify,
  requireAuth,
  validate,
} from '@pirento/shared/server';
import {config} from '../config.js';
import {FamilyLink} from '../models/FamilyLink.js';
import {User} from '../models/User.js';

export const familyRoutes = Router();
familyRoutes.use('/me/family', requireAuth);

const issued = (userId) =>
  callService(config.identityUrl, '/internal/issued', {userId}, {timeoutMs: 4000})
    .then((r) => Boolean(r?.issued))
    .catch(() => null); // unknown, shown as such

familyRoutes.get('/me/family', async (req, res) => {
  const me = req.user.sub;
  const links = await FamilyLink.find({$or: [{ownerId: me}, {memberId: me}]}).lean();
  const ids = links.map((l) => (l.ownerId === me ? l.memberId : l.ownerId));
  const people = new Map(
    (await User.find({_id: {$in: ids.filter(isId)}}, {name: 1, phone: 1}).lean()).map((u) => [String(u._id), u]),
  );
  const view = async (l) => {
    const mine = l.ownerId === me;
    const other = people.get(mine ? l.memberId : l.ownerId);
    return {
      _id: l._id,
      role: mine ? 'owner' : 'member',
      status: l.status,
      relation: l.relation,
      name: other?.name ?? 'Pirento customer',
      phone: other?.phone ? maskPhone(other.phone) : '',
      // Only the owner, and only once the member said yes.
      bharatId: mine && l.status === 'joined' ? await issued(l.memberId) : undefined,
    };
  };
  res.json({data: {links: await Promise.all(links.map(view)), rules: FAMILY}});
});

familyRoutes.post(
  '/me/family',
  validate(z.object({phone: z.string().min(10).max(20), relation: z.string().trim().max(30).default('')})),
  async (req, res) => {
    const me = req.user.sub;
    const phone = toPhone(req.body.phone);
    if (!phone) throw badInput('Enter a 10-digit mobile number');
    const them = await User.findOne({phone, role: 'customer', suspended: {$ne: true}}, {_id: 1}).lean();
    if (!them) throw notFound('No Pirento account has this mobile. Ask them to make one first, then invite them.');
    const memberId = String(them._id);
    if (memberId === me) throw badInput('That is your own mobile');
    const link = await createWithin(FamilyLink, {ownerId: me}, FAMILY.maxMembers, {
      ownerId: me,
      memberId,
      relation: req.body.relation,
    }).catch((err) => {
      if (err.code === 11000) throw conflict('ALREADY', 'They are already in your family list');
      throw err;
    });
    if (!link) throw conflict('FAMILY_FULL', `A family list holds at most ${FAMILY.maxMembers} people`);
    const owner = await User.findById(me, {name: 1}).lean();
    notify(memberId, {
      event: 'family.invite',
      brand: 'Pirento',
      label: 'Family',
      big: `${owner?.name ?? 'Someone'} asked you to join their family`,
      note: 'Accept to let them see whether your Bharat ID is issued and send you wallet money. Nothing else is shared.',
      link: '/account#family',
    });
    res.status(201).json({data: {ok: true}});
  },
);

/** The member says yes (conditional on still being invited). */
familyRoutes.post('/me/family/:id/accept', async (req, res) => {
  const done = isId(req.params.id)
    ? await FamilyLink.findOneAndUpdate(
        {_id: req.params.id, memberId: req.user.sub, status: 'invited'},
        {$set: {status: 'joined', joinedAt: new Date()}},
        {new: true},
      )
    : null;
  if (!done) throw notFound('Invitation not found');
  res.json({data: {ok: true}});
});

/** Either side ends it, or the member turns the invitation down. */
familyRoutes.delete('/me/family/:id', async (req, res) => {
  const me = req.user.sub;
  const gone = isId(req.params.id)
    ? await FamilyLink.findOneAndDelete({_id: req.params.id, $or: [{ownerId: me}, {memberId: me}]})
    : null;
  if (!gone) throw notFound('Not found');
  res.json({data: {ok: true}});
});

/** The owner sends wallet money to a joined member; `key` makes a double click move it once. */
familyRoutes.post(
  '/me/family/:id/send',
  validate(z.object({amount: z.number().int().min(1).max(FAMILY.maxSendRupees), key: z.uuid()})),
  async (req, res) => {
    const me = req.user.sub;
    const link = isId(req.params.id)
      ? await FamilyLink.findOne({_id: req.params.id, ownerId: me, status: 'joined'}).lean()
      : null;
    if (!link) throw notFound('Only someone who joined your family can get money from you');
    const owner = await User.findById(me, {name: 1}).lean();
    const amount = req.body.amount * 100;
    await callService(config.walletUrl, '/internal/transfer', {
      from: me,
      to: link.memberId,
      amount,
      ref: `family-${req.body.key}`,
      note: `Family: ${owner?.name ?? 'Pirento customer'}`.slice(0, 140),
    }).catch((err) => {
      throw new ApiError(err.status ?? 502, err.code ?? 'WALLET', err.message);
    });
    notify(link.memberId, {
      event: 'family.money',
      brand: 'Pirento',
      label: 'Wallet',
      big: `₹${req.body.amount.toLocaleString('en-IN')} from ${owner?.name ?? 'your family'}`,
      note: 'It is in your Pirento wallet.',
      link: '/wallet',
    });
    res.json({data: {ok: true}});
  },
);
