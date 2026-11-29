// The auth service's own notices, worded once: a new sign-in, a changed password and account deletion for the
// person; new staff, role changes, staff sign-in failures and deletions to decide for the superadmins. They go
// straight to the notification centre in this service and never fail the request that caused them.
import {deviceName} from '@pirento/shared';
import {deviceHash} from '@pirento/shared/server';
import {deliver, sendDirect, takeOnce, toStaff} from './notices.js';
import {User} from '../models/User.js';
import {AuditLog} from '../models/AuditLog.js';

const quietly = (what) => (err) => console.error('notice lost', what, err.message);

const tell = (user, row) => deliver(user, {userId: String(user._id), brand: 'Pirento', link: '', ...row});
const team = (area, row) => toStaff(area, {brand: 'Pirento admin', link: '', ...row});

/**
 * Remembers the browser a person signs in from; a browser not seen before (after their first) gets them a notice.
 * One conditional update, so two quick sign-ins from the same browser tell them once.
 */
export async function noteSignIn(user, userAgent) {
  const hash = deviceHash(userAgent);
  const before = await User.findOneAndUpdate(
    {_id: user._id, devices: {$ne: hash}},
    {$push: {devices: {$each: [hash], $slice: -10}}},
    {projection: {devices: 1}},
  );
  if (!before?.devices.length) return; // known browser, or the very first sign-in
  tell(user, {
    event: 'account.signin',
    label: 'New sign-in',
    big: deviceName(userAgent),
    note: 'Someone signed in to your Pirento account from a new browser. Not you? Change your password now.',
    link: '/account',
  }).catch(quietly('sign-in'));
}

export const passwordChanged = (user) =>
  tell(user, {
    event: 'account.changed',
    label: 'Your account',
    big: 'Password changed',
    note: 'Your Pirento password was changed. Not you? Contact support at once.',
    link: '/support',
  }).catch(quietly('password'));

/** Asked for, turned down, or withdrawn: to the person. Done: to the email it had, since the account is gone. */
export function deletionNotice(user, step, answer = '') {
  const words = {
    requested: ['We have your request', 'Our team decides soon. You can withdraw it until then.'],
    rejected: ['Not deleted', answer || 'Our team could not delete your account. Ask support why.'],
  }[step];
  return tell(user, {
    event: 'account.deletion',
    label: 'Delete my account',
    big: words[0],
    note: words[1],
    link: '/account',
  }).catch(quietly('deletion'));
}

export const deletionDone = (email) =>
  sendDirect(
    {email},
    {
      event: 'account.deletion',
      brand: 'Pirento',
      label: 'Delete my account',
      big: 'Your account is deleted',
      note: 'Your personal details are gone. Orders and invoices stay without them, as tax rules ask.',
    },
    {channels: ['email']},
  ).catch(quietly('deletion done'));

export const deletionToDecide = (doc) =>
  team('accounts', {
    event: 'staff.deletion',
    label: 'Delete my account',
    big: 'New request',
    note: `${doc.email.slice(0, 2)}•••@${doc.email.split('@')[1] ?? ''} asks to delete their account.`,
    link: '/admin/deletions',
    key: `deletion-${doc._id}`,
  }).catch(quietly('deletion request'));

/** A staff account made, or a role changed: the superadmins hear of every change to who can do what. */
export const staffChanged = (actor, user, what) =>
  team('audit', {
    event: 'staff.security',
    label: 'Team',
    big: what,
    note: `${user.staffId ?? user.email} · ${user.role}, by ${actor}.`,
    link: '/admin/audit',
  }).catch(quietly('staff change'));

/** Five wrong passwords for one staff ID in 15 minutes: the superadmins hear once an hour per staff ID. */
export async function staffLoginFailed(staffId) {
  const since = new Date(Date.now() - 15 * 60_000);
  const tries = await AuditLog.countDocuments({
    action: 'auth.staff_login_failed',
    target: staffId,
    createdAt: {$gte: since},
  });
  if (tries < 5 || !(await takeOnce(`staff-login-${staffId}-${new Date().toISOString().slice(0, 13)}`))) return;
  team('audit', {
    event: 'staff.security',
    label: 'Staff sign-in',
    big: `${tries} wrong passwords`,
    note: `For staff ID "${staffId}" in the last 15 minutes. Check the audit log.`,
    link: '/admin/audit',
  }).catch(quietly('staff login'));
}
