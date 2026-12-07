// Messages the owner leaves for their nominees: a title (plain, for the list) and the words, sealed, opened by the
// owner with the PIN and by a nominee only on the release page. One may point at a vault file (a video or voice
// note), which then goes with it.
import {Router} from 'express';
import {z} from 'zod';
import {BHARAT_ID_NOMINEE} from '@pirento/shared';
import {badInput, createWithin, decrypt, encrypt, isId, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {Person} from '../models/Person.js';
import {VaultFile} from '../models/VaultFile.js';
import {VaultMessage} from '../models/VaultMessage.js';
import {logAction} from '../lib/log.js';
import {requireFresh, requireUnlock} from '../lib/unlock.js';
import {findOwned} from './owned.js';

export const messageRoutes = Router();
const MAX = 20;

export const openMessage = (m) => decrypt(config.key, m.body).toString();

messageRoutes.get('/messages', async (req, res) => {
  res.json({
    data: await VaultMessage.find({userId: req.user.sub}, {body: 0}).sort({createdAt: -1}).lean(),
  });
});

const body = z.object({
  to: z.string().max(40),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(5000),
  fileId: z.string().max(40).nullable().optional(),
});

async function checked(userId, b) {
  if (![BHARAT_ID_NOMINEE, 'all'].includes(b.to)) {
    if (!isId(b.to) || !(await Person.exists({_id: b.to, userId, role: 'nominee'}))) {
      throw badInput('Choose one of your nominees');
    }
  }
  if (b.fileId && (!isId(b.fileId) || !(await VaultFile.exists({_id: b.fileId, userId})))) {
    throw badInput('Choose a file from your vault');
  }
}

messageRoutes.post('/messages', requireFresh, validate(body), async (req, res) => {
  await checked(req.user.sub, req.body);
  const m = await createWithin(VaultMessage, {userId: req.user.sub}, MAX, {
    userId: req.user.sub,
    to: req.body.to,
    title: req.body.title,
    body: encrypt(config.key, Buffer.from(req.body.body)),
    fileId: req.body.fileId || undefined,
  });
  if (!m) throw badInput(`Up to ${MAX} messages`);
  await logAction(req.user.sub, 'message.add', {target: m.title, pin: true});
  res.status(201).json({data: {_id: m._id, to: m.to, title: m.title, fileId: m.fileId}});
});

messageRoutes.get('/messages/:id', requireUnlock, async (req, res) => {
  const m = await findOwned(VaultMessage, req);
  await logAction(req.user.sub, 'message.open', {target: m.title, pin: true});
  res
    .set('cache-control', 'no-store')
    .json({data: {_id: m._id, to: m.to, title: m.title, fileId: m.fileId, body: openMessage(m)}});
});

messageRoutes.put('/messages/:id', requireFresh, validate(body), async (req, res) => {
  const m = await findOwned(VaultMessage, req);
  await checked(req.user.sub, req.body);
  m.set({
    to: req.body.to,
    title: req.body.title,
    body: encrypt(config.key, Buffer.from(req.body.body)),
    fileId: req.body.fileId || undefined,
  });
  await m.save();
  await logAction(req.user.sub, 'message.change', {target: m.title, pin: true});
  res.json({data: {_id: m._id, to: m.to, title: m.title, fileId: m.fileId}});
});

messageRoutes.delete('/messages/:id', requireFresh, async (req, res) => {
  const m = await findOwned(VaultMessage, req);
  await m.deleteOne();
  await logAction(req.user.sub, 'message.delete', {target: m.title, pin: true});
  res.json({data: {deleted: true}});
});
