// Deleting an account across every service.
import {callService, conflict} from '@pirento/shared/server';
import {config} from '../config.js';
import {clearFailures} from './backoff.js';
import {endAllSessions} from './session.js';
import {NoticeDelivery} from '../models/NoticeDelivery.js';
import {Notice} from '../models/Notice.js';
import {NoticeQueue} from '../models/NoticeQueue.js';
import {FamilyLink} from '../models/FamilyLink.js';
import {PushSub} from '../models/PushSub.js';
import {WebhookLog} from '../models/WebhookLog.js';

/**
 * Deletes an account across the ecosystem. Every service that keeps personal
 * data forgets it first; if one fails, nothing here changes and the superadmin
 * can try again. Orders, the wallet ledger and tickets stay, tied to an
 * anonymous account, because accounts and tax rules need them.
 */
export async function forgetUser(user) {
  const {balance} = await callService(config.walletUrl, '/internal/balance', {userId: String(user._id)});
  if (balance > 0) throw conflict('HAS_BALANCE', 'This wallet still holds money. Pay it out before deleting.');

  for (const url of config.forgetUrls())
    await callService(url, '/internal/forget', {userId: String(user._id), email: user.email});

  // A provider's webhook may carry their email or mobile (a payment's contact, a WhatsApp message).
  const marks = [user.email, user.phone && String(user.phone).replace(/\D/g, '').slice(-10)].filter(Boolean);
  if (marks.length)
    await WebhookLog.deleteMany({
      $or: marks.map((m) => ({body: {$regex: m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}})),
    });
  await clearFailures([`user:${user.email}`, `user:${user.username}`, `staff:${user.staffId}`]);
  user.email = `deleted-${user._id}@deleted.invalid`;
  user.name = '';
  user.phone = undefined; // unique: kept, it would also block this mobile from a new account
  user.username = undefined;
  user.billing = undefined;
  user.noticePrefs = undefined;
  user.devices = [];
  user.signIns = [];
  user.staffNotes = [];
  user.tags = [];
  user.role = 'customer';
  user.products = [];
  // No way back in: no staff door, no Google link.
  user.staffId = undefined;
  user.googleId = undefined;
  user.passwordHash = undefined;
  user.suspended = true;
  await user.save();
  await endAllSessions(user._id);
  await Notice.deleteMany({userId: String(user._id)});
  await NoticeDelivery.deleteMany({userId: String(user._id)});
  await NoticeQueue.deleteMany({userId: String(user._id)});
  await PushSub.deleteMany({userId: String(user._id)});
  await FamilyLink.deleteMany({$or: [{ownerId: String(user._id)}, {memberId: String(user._id)}]});
  return user;
}
