// Every notice the identity service sends, worded once: to Bharat ID holders (application, decisions, PIN,
// sharing, a business checking their ID), to Bharat ID for Business owners (requests, keys, credit, usage), and to
// the reviewers about work waiting. The PIN itself is never sent. None of these ever fails the caller.
import {CONSENT_FIELDS} from '@pirento/shared';
import {alertTeam, callService, clearStaffNotices, notify, notifyStaff} from '@pirento/shared/server';
import {config} from '../config.js';

const DASH = '/bharat-id/dashboard';
const BUSINESS_DASH = '/bharat-id/business/dashboard';
const rupees = (paise) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
const day = () => new Date().toISOString().slice(0, 10);

const toHolder = (userId, row) => notify(userId, {brand: 'Bharat ID', link: DASH, ...row});
const companyOf = (b) => (b.profile?.legalName ?? b.request.company).slice(0, 80);
const toOwner = (b, row) =>
  b.userId && notify(b.userId, {brand: 'Bharat ID for Business', link: BUSINESS_DASH, label: companyOf(b), ...row});

// ── Holders ──

export const applicationSubmitted = (doc) =>
  toHolder(doc.userId, {
    event: 'bharat-id.submitted',
    label: 'Your application',
    big: 'In review',
    note: 'Our team checks it and tells you here. You cannot edit it while it is in review.',
  });

export const applicationDecided = (doc, decision, reason) =>
  toHolder(doc.userId, {
    event: 'bharat-id.decision',
    label: 'Your application',
    big: decision === 'approve' ? doc.bharatId : 'Needs changes',
    note:
      decision === 'approve'
        ? doc.pin?.hash
          ? 'Your Bharat ID is issued. You can now sign in with your Bharat ID, the PIN you set and your date of birth. Open the Bharat ID dashboard to see and download your card.'
          : 'Your Bharat ID is issued. Set your 6-digit PIN in the Bharat ID dashboard (PIN) to sign in with it, and open the dashboard to see your card.'
        : `Our team could not approve it yet: ${reason}. Fix it and submit again from your dashboard.`,
  });

export const idHeld = (doc, action, reason) =>
  toHolder(doc.userId, {
    event: 'bharat-id.status',
    label: action === 'suspend' ? 'Your Bharat ID is suspended' : 'Your Bharat ID works again',
    big: doc.bharatId,
    note:
      action === 'suspend'
        ? `Our team suspended it: ${reason}. It cannot be used to sign in or be checked until it is restored. Reply to this email or open a support ticket if you think this is wrong.`
        : 'Our team restored it. You can sign in and share it again as before.',
  });

export const changeDecided = (ask, sectionTitle, decision, reason) =>
  toHolder(ask.userId, {
    event: 'bharat-id.change',
    label: `Change to ${sectionTitle.toLowerCase()}`,
    big: decision === 'approve' ? 'Updated' : 'Not changed',
    note:
      decision === 'approve'
        ? 'Our team approved your change. Your Bharat ID now shows the new details.'
        : `Our team could not make this change: ${reason}. You can ask again from your Bharat ID dashboard.`,
  });

export const sharingAsked = (userId, consent, fields) =>
  toHolder(userId, {
    event: 'bharat-id.sharing',
    link: `${DASH}/sharing`,
    label: 'Sharing request',
    big: consent.businessName.slice(0, 80),
    note: `${consent.businessName} asks to see your ${fields.map((f) => CONSENT_FIELDS[f]).join(', ')}, for: ${consent.purpose}. Open your Bharat ID dashboard to allow or decline it.`,
  });

export const pinLocked = (doc) =>
  toHolder(doc.userId, {
    event: 'bharat-id.pin',
    link: `${DASH}/pin`,
    label: 'Your PIN',
    big: 'Locked for 15 minutes',
    note: 'Someone typed a wrong PIN 5 times in a row. Not you? Change your PIN once it opens again.',
    once: `pin-locked-${doc._id}-${new Date().toISOString().slice(0, 15)}`,
  });

export const pinChanged = (doc, first) =>
  toHolder(doc.userId, {
    event: 'bharat-id.pin',
    link: `${DASH}/pin`,
    label: 'Your PIN',
    big: first ? 'PIN set' : 'PIN changed',
    note: first ? 'Your Bharat ID PIN is set.' : 'Your Bharat ID PIN was changed. Not you? Contact support at once.',
  });

const CHECKS = {
  verify: 'looked up your Bharat ID',
  'consent.read': 'read the details you allowed',
  'auth.request': 'asked you to prove it is you',
};

/** A business used the API on a holder's live ID: once a day per business, in their bell. */
export function idChecked(req, row) {
  if (req.mode !== 'live' || !row.userId || !CHECKS[row.action]) return;
  toHolder(row.userId, {
    event: 'bharat-id.checked',
    link: `${DASH}/sharing`,
    label: companyOf(req.business),
    big: 'Checked your ID',
    note: `${companyOf(req.business)} ${CHECKS[row.action]}. See every check in Sharing.`,
    once: `checked-${row.userId}-${req.business._id}-${row.action}-${day()}`,
  });
}

/** A safety change the holder made (PIN reset, frozen, opened again, mobile changed): important, so it always goes. */
export const holderSafety = (doc, kind, big, note) =>
  toHolder(doc.userId, {
    event: kind === 'pin' ? 'bharat-id.pin' : 'bharat-id.status',
    label: doc.bharatId ? `Bharat ID ${doc.bharatId.slice(-4)}` : 'Your Bharat ID',
    big,
    note,
  });

/** An allowed sharing ends in 7 days (or ended): the holder may allow it again when the business asks. */
export const sharingEnds = (c, ended) =>
  toHolder(c.userId, {
    event: 'bharat-id.sharing',
    link: `${DASH}/sharing`,
    label: c.businessName,
    big: ended ? 'Sharing ended' : 'Sharing ends in 7 days',
    note: ended
      ? `${c.businessName} can no longer read the details you allowed.`
      : `${c.businessName} can read the details you allowed until ${c.expiresAt.toISOString().slice(0, 10)}.`,
    once: `sharing-${c._id}-${ended ? 'ended' : 'soon'}`,
  });

// ── Business owners ──

export const businessMoved = (b, big, note) => toOwner(b, {event: 'business.request', big, note});

/** A request turned down before any account was made: email only, to the address it came from. */
export const businessTurnedDown = (b, reason) =>
  callService(config.authUrl, '/internal/notify-email', {
    email: b.request.email,
    brand: 'Bharat ID for Business',
    label: b.request.company.slice(0, 80),
    big: 'Not approved',
    note: `We could not approve your request: ${reason}. Reply to this email or write to support@pirento.com if you have questions.`,
  }).catch((err) => console.error('business reject email', err.message));

export const keyMade = (b, key) =>
  toOwner(b, {
    event: 'business.key',
    big: `${key.mode === 'live' ? 'Live' : 'Test'} key made`,
    note: `${key.prefix}…${key.label ? ` (${key.label})` : ''}. Not you? Revoke it in API keys.`,
  });

export const keyRevoked = (b, key) =>
  toOwner(b, {event: 'business.key', big: 'Key revoked', note: `${key.prefix}… no longer works.`});

/** Live calls stopped for want of credit, or the credit is running low: once a day each. */
export const creditOut = (b) =>
  toOwner(b, {
    event: 'business.credit',
    link: `${BUSINESS_DASH}/billing`,
    big: 'Credit used up',
    note: 'Live calls are stopped. Add money in Billing to start them again.',
    once: `credit-out-${b._id}-${day()}`,
  });

export const creditLow = (b, balance) =>
  toOwner(b, {
    event: 'business.credit',
    link: `${BUSINESS_DASH}/billing`,
    big: `Credit low · ${rupees(balance)}`,
    note: 'Add money in Billing so live calls do not stop.',
    once: `credit-low-${b._id}-${day()}`,
  });

export const monthlyUsage = (b, month, calls) =>
  toOwner(b, {
    event: 'business.usage',
    label: `${companyOf(b)} · ${month}`,
    big: `${calls.toLocaleString('en-IN')} live call${calls === 1 ? '' : 's'}`,
    note: 'Every call is in your consent and checks logs; payments are in Billing.',
    once: `usage-${b._id}-${month}`,
  });

// ── Reviewers ──

export const applicationToReview = (doc) =>
  notifyStaff('identity', {
    event: 'staff.identity-review',
    label: 'Bharat ID',
    big: 'New application',
    note: `${doc.fullName ?? 'An applicant'}${doc.state ? `, ${doc.state}` : ''}.`,
    link: '/admin/bharat-id',
    key: `identity-${doc._id}`,
  });

export const changeToReview = (ask, sectionTitle) =>
  notifyStaff('identity', {
    event: 'staff.identity-review',
    label: ask.bharatId,
    big: `Change to ${sectionTitle.toLowerCase()}`,
    note: ask.note || 'The holder asks to change one step of their ID.',
    link: '/admin/bharat-id',
    key: `change-${ask._id}`,
  });

export const businessToReview = (b, big) =>
  notifyStaff('business', {
    event: 'staff.business-review',
    label: companyOf(b),
    big,
    note: `${b.request.type ?? 'Organisation'} · ${b.request.website ?? b.request.email}.`,
    link: '/admin/business',
    key: `business-${b._id}`,
  });

/** Decided: out of every reviewer's bell. */
export const reviewed = (key) => clearStaffNotices(key);

export const digioDown = (why) => alertTeam('Digio', why);

/** A Basic holder finished the video KYC: the team checks it to make the ID Full. */
export const upgradeToReview = (doc) =>
  notifyStaff('identity', {
    event: 'staff.identity-review',
    label: 'Bharat ID',
    big: 'Video KYC to check',
    note: `${doc.fullName ?? 'A holder'} (${doc.bharatId}) did the video KYC for a Full Bharat ID.`,
    link: '/admin/bharat-id?tab=upgrades',
    key: `identity-upgrade-${doc._id}`,
  });

export const upgradeDecided = (doc, decision, reason) =>
  toHolder(doc.userId, {
    event: 'bharat-id.status',
    label: decision === 'approve' ? 'Your Bharat ID is Full' : 'Video KYC sent back',
    big: doc.bharatId,
    note:
      decision === 'approve'
        ? 'Our team checked your video KYC. Your Bharat ID is now Full, with every limit open.'
        : `Our team could not accept the video KYC: ${reason}. Do it again from your Bharat ID dashboard.`,
  });
