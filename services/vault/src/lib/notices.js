// Every notice Pirento Vault sends, worded once: to the owner (check-in reminders, documents expiring, linked
// accounts, the vault opened on a new browser, the nominee plan), the nominee's release text, and the vault team's
// cases. Never anything stored in the vault itself. None of these ever fails the caller.
import {LEGACY, deviceName} from '@pirento/shared';
import {callService, clearStaffNotices, deviceHash, notify, notifyStaff} from '@pirento/shared/server';
import {config} from '../config.js';
import {VaultDevice} from '../models/VaultDevice.js';

const toOwner = (userId, row) => notify(userId, {brand: 'Pirento Vault', link: '/vault/dashboard', ...row});

// ── The owner ──

export const checkinReminder = (plan, reminder, months, token) =>
  toOwner(plan.userId, {
    event: 'vault.checkin',
    label: 'Are you well?',
    big: `Reminder ${reminder} of ${LEGACY.reminderMonths.length}`,
    note: `We have not seen you in your vault for ${months} months. Tap the link to tell us you are here. If we hear nothing after the last reminder, our team will call your nominee.`,
    link: `${config.siteUrl}/vault/alive?t=${token}`,
  });

export const documentExpiring = (f, days) =>
  toOwner(f.userId, {
    event: 'vault.expiry',
    link: '/vault/dashboard/files',
    label: f.label ?? 'Document',
    big: `Expires in ${days} day${days === 1 ? '' : 's'}`,
    note: `${f.name} expires on ${f.expiresOn.toISOString().slice(0, 10)}. Renew it, then upload the new one to your vault.`,
  });

export const holdingsFetched = (link, stored) =>
  toOwner(link.userId, {
    event: 'vault.linked',
    link: '/vault/dashboard/linked',
    label: 'Linked accounts',
    big: `${stored} holdings updated`,
    note: 'Your mutual funds, stocks, ETFs and insurance were fetched through Digio and sealed in your vault.',
  });

export const linkEnded = (link) =>
  toOwner(link.userId, {
    event: 'vault.consent',
    link: '/vault/dashboard/linked',
    label: 'Linked accounts',
    big: 'Permission ended',
    note: 'The permission you gave through Digio has ended, so holdings no longer refresh. Link again to keep them fresh.',
  });

export const nomineePlan = (userId, on) =>
  toOwner(userId, {
    event: 'vault.nominee',
    link: '/vault/dashboard/legacy',
    label: 'Nominee plan',
    big: on ? 'Turned on' : 'Turned off',
    note: on
      ? 'Items you mark go to your Bharat ID nominee after a verified death. Not you? Change your PIN and turn it off.'
      : 'Nothing goes to your nominee now. Not you? Change your PIN.',
  });

/**
 * Remembers the browser that unlocked the vault; one not seen before (after the first) tells the owner. The unique
 * index decides, so two quick unlocks from a new browser tell them once.
 */
export async function noteUnlock(userId, userAgent) {
  const hash = deviceHash(userAgent);
  const before = await VaultDevice.countDocuments({userId});
  try {
    await VaultDevice.create({userId, hash});
  } catch (err) {
    if (err.code === 11000) return; // a browser they used before
    throw err;
  }
  if (!before) return; // the first browser ever
  toOwner(userId, {
    event: 'vault.opened',
    label: 'Vault opened',
    big: deviceName(userAgent),
    note: 'Your vault was unlocked with your PIN on a browser it has not seen. Not you? Change your Bharat ID PIN now.',
  });
}

/** The release text to the nominee, who may have no account: on the vault.release event's fixed channel. */
export const nomineeText = (mobile, ownerName, link) =>
  callService(config.authUrl, '/internal/notify-to', {
    phone: `+91${mobile}`,
    event: 'vault.release',
    brand: 'Pirento Vault',
    label: 'You are a nominee',
    big: 'Open what was left for you',
    note: `${ownerName} named you as nominee. A code goes to this mobile when you open it.`,
    link,
  }).catch((err) => console.error('release sms', err.message));

// ── The vault team ──

/** The reminders went unanswered: the team calls the nominee. */
export const caseNeedsCall = (plan) =>
  notifyStaff('vault', {
    event: 'staff.vault-case',
    label: 'Vault case',
    big: 'Call the nominee',
    note: `No answer to ${LEGACY.reminderMonths.length} reminders. Call the nominee and emergency contact.`,
    link: '/admin/vault',
    key: `vault-call-${plan._id}`,
  });

export const caseCalled = (plan) => clearStaffNotices(`vault-call-${plan._id}`);

/** A death certificate is checked: a superadmin decides the release. */
export const caseReadyToRelease = (plan, certificate) =>
  notifyStaff('vaultRelease', {
    event: 'staff.vault-release',
    label: 'Vault case',
    big: 'Certificate checked',
    note: `Death certificate ${certificate.number} (${certificate.method === 'api-setu' ? 'API Setu' : 'checked by hand'}). Decide the release.`,
    link: '/admin/vault',
    key: `vault-release-${plan._id}`,
  });

export const caseReleased = (plan) => clearStaffNotices(`vault-release-${plan._id}`);

// ── People in the plan, the calendar, family and plans ──

/** Tells a nominee or trusted contact they were named (the owner chose to); they may have no account. */
export const namedText = (mobile, ownerName, role) =>
  callService(config.authUrl, '/internal/notify-to', {
    phone: `+91${mobile}`,
    event: 'vault.named',
    brand: 'Pirento Vault',
    label: 'You were named',
    big: role === 'trusted' ? `Trusted contact for ${ownerName}` : `Nominee for ${ownerName}`,
    note:
      role === 'trusted'
        ? `${ownerName} named you as a trusted contact. If they stop answering us, we may ask you whether they are well. Nothing to do now.`
        : `${ownerName} named you as a nominee in Pirento Vault. Nothing to do now; we contact you only if it is ever needed.`,
  });

/** Reminders went unanswered: a trusted contact is asked to tap if the owner is well. */
export const vouchText = (mobile, ownerName, link) =>
  callService(config.authUrl, '/internal/notify-to', {
    phone: `+91${mobile}`,
    event: 'vault.vouch',
    brand: 'Pirento Vault',
    label: `Is ${ownerName} well?`,
    big: 'Tap if you know they are',
    note: `${ownerName} named you as a trusted contact and has not answered our reminders. If they are well, tap the link. If not, ignore this.`,
    link,
  }).catch((err) => console.error('vouch sms', err.message));

export const vouched = (userId, name) =>
  toOwner(userId, {
    event: 'vault.checkin',
    link: '/vault/dashboard/legacy',
    label: 'Are you well?',
    big: 'Your trusted contact answered',
    note: `${name} told us you are well, so your plan is back to active. Open your vault once to confirm.`,
  });

export const dateSoon = (r, d, days) =>
  toOwner(r.userId, {
    event: 'vault.date',
    link: '/vault/dashboard/calendar',
    label: r.title,
    big: `${d.label} in ${days} day${days === 1 ? '' : 's'}`,
    note: `On ${d.on.toISOString().slice(0, 10)}.`,
    once: `vault-date-${r._id}-${+d.on}-${days}`,
  });

export const sharedWithYou = (viewerId, ownerName, title) =>
  notify(viewerId, {
    event: 'vault.shared',
    brand: 'Pirento Vault',
    link: '/vault/dashboard/family',
    label: 'Shared with you',
    big: ownerName,
    note: `${ownerName} shared "${title}" for you to read in your vault.`,
  });

export const planBought = (userId, plan) =>
  toOwner(userId, {
    event: 'vault.plan',
    link: '/vault/dashboard/plans',
    label: `${plan.name} plan`,
    big: 'Active',
    note: `Until ${plan.until.toISOString().slice(0, 10)}. Paid from your wallet.`,
  });
