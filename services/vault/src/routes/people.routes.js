// The people in a vault owner's plan: nominees beyond the Bharat ID one (each may be another's backup) and trusted
// contacts. Adding, changing and telling them needs the PIN typed just now; mobiles are sealed and shown masked.
import {Router} from 'express';
import {z} from 'zod';
import {BHARAT_ID_NOMINEE, PERSON_RELATIONS, personProblem} from '@pirento/shared';
import {badInput, conflict, encrypt, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Credential} from '../models/Credential.js';
import {Person} from '../models/Person.js';
import {Record} from '../models/Record.js';
import {VaultFile} from '../models/VaultFile.js';
import {contactsOf, maskedContacts, mobileOf} from '../lib/contacts.js';
import {giveSlot, limitsOf, takeSlot} from '../lib/limits.js';
import {logAction} from '../lib/log.js';
import {namedText} from '../lib/notices.js';
import {requireFresh} from '../lib/unlock.js';
import {findOwned} from './owned.js';

export const peopleRoutes = Router();

const view = (p) => ({
  _id: p._id,
  role: p.role,
  name: p.name,
  relation: p.relation,
  mobile: `••••• •${p.last4}`,
  backupFor: p.backupFor ?? null,
  informedAt: p.informedAt ?? null,
});

peopleRoutes.get('/people', async (req, res) => {
  const [people, contacts, limits] = await Promise.all([
    Person.find({userId: req.user.sub}).sort({role: 1, createdAt: 1}).lean(),
    maskedContacts(req.user.sub),
    limitsOf(req.user.sub),
  ]);
  res.json({data: {people: people.map(view), bharatIdNominee: contacts.nominee, limits}});
});

const body = z.object({
  role: z.enum(['nominee', 'trusted']),
  name: z.string().trim().max(80),
  relation: z.enum(PERSON_RELATIONS),
  mobile: z.string().trim().max(10),
  backupFor: z.string().max(40).nullable().optional(),
});

async function backupOk(userId, backupFor, self) {
  if (!backupFor || backupFor === BHARAT_ID_NOMINEE) return;
  if (backupFor === String(self)) throw badInput('A nominee cannot be their own backup');
  const other = await Person.exists({_id: backupFor, userId, role: 'nominee'}).catch(() => null);
  if (!other) throw badInput('Choose one of your nominees');
}

peopleRoutes.post('/people', requireFresh, validate(body), async (req, res) => {
  const problem = personProblem(req.body);
  if (problem) throw badInput(problem);
  const userId = req.user.sub;
  const backupFor = req.body.role === 'nominee' ? (req.body.backupFor ?? null) : null;
  await backupOk(userId, backupFor);
  await takeSlot(userId, req.body.role);
  try {
    const p = await Person.create({
      userId,
      role: req.body.role,
      name: req.body.name,
      relation: req.body.relation,
      mobile: encrypt(config.key, Buffer.from(req.body.mobile)),
      last4: req.body.mobile.slice(-4),
      backupFor,
    });
    await logAction(userId, `${p.role}.add`, {target: p.name, pin: true});
    res.status(201).json({data: view(p)});
  } catch (err) {
    await giveSlot(userId, req.body.role);
    throw err;
  }
});

peopleRoutes.put('/people/:id', requireFresh, validate(body.partial({mobile: true})), async (req, res) => {
  const p = await findOwned(Person, req);
  const next = {...view(p), ...req.body, role: p.role, mobile: req.body.mobile || mobileOf(p)};
  const problem = personProblem(next);
  if (problem) throw badInput(problem);
  const backupFor = p.role === 'nominee' ? (req.body.backupFor ?? null) : null;
  await backupOk(req.user.sub, backupFor, p._id);
  p.set({name: next.name, relation: next.relation, backupFor});
  if (req.body.mobile) p.set({mobile: encrypt(config.key, Buffer.from(next.mobile)), last4: next.mobile.slice(-4)});
  await p.save();
  await logAction(req.user.sub, `${p.role}.change`, {target: p.name, pin: true});
  res.json({data: view(p)});
});

/** Removing a nominee who still holds items would leave splits that do not add up, so it is refused. */
peopleRoutes.delete('/people/:id', requireFresh, async (req, res) => {
  const p = await findOwned(Person, req);
  const id = String(p._id);
  const holds = await Promise.all(
    [Record, Credential, VaultFile].map((M) => M.exists({userId: req.user.sub, 'to.id': id})),
  );
  if (holds.some(Boolean)) throw conflict('HOLDS_ITEMS', 'Give their items to someone else first');
  await p.deleteOne();
  await Person.updateMany({userId: req.user.sub, backupFor: id}, {$set: {backupFor: null}});
  await giveSlot(req.user.sub, p.role);
  await logAction(req.user.sub, `${p.role}.remove`, {target: p.name, pin: true});
  res.json({data: {deleted: true}});
});

/** Tells the person by SMS that they were named, at most once in 30 days (a conditional update decides). */
peopleRoutes.post('/people/:id/inform', requireFresh, async (req, res) => {
  const p = await findOwned(Person, req);
  const now = new Date();
  const took = await Person.updateOne(
    {
      _id: p._id,
      $or: [{informedAt: {$exists: false}}, {informedAt: null}, {informedAt: {$lt: new Date(+now - 30 * 86_400_000)}}],
    },
    {$set: {informedAt: now}},
  );
  if (!took.modifiedCount) throw conflict('TOLD', 'They were told in the last 30 days');
  const {name} = await contactsOf(req.user.sub);
  try {
    await namedText(mobileOf(p), name || 'Someone', p.role);
  } catch (err) {
    await Person.updateOne({_id: p._id, informedAt: now}, {$set: {informedAt: p.informedAt ?? null}});
    throw err;
  }
  await logAction(req.user.sub, `${p.role}.inform`, {target: p.name, pin: true});
  res.json({data: {informedAt: now}});
});
