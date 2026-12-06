// The notification centre. Sends one notice: kept for the dashboard bell, then on each channel admin left on for its
// event and the person allows (email, SMS, WhatsApp), each in its own format (renderNotice, shared). Every channel's
// outcome is logged. "Important" events (money, identity, safety) ignore a person's email and SMS switches; WhatsApp
// always needs their opt-in, as Meta requires. Team events go on the bell and email only (texts for critical alerts), a
// text that may wait is held through quiet hours, and a failure on one channel never stops the others or the caller.
import {NOTICE_CHANNELS, NOTICE_EVENTS, noticeEvent, quietUntil, renderNotice} from '@pirento/shared';
import {ACCESS, NO_TEAM_NOTICES, cached, env, forget, sendWhatsApp, whatsappOn} from '@pirento/shared/server';
import {Notice} from '../models/Notice.js';
import {NoticeDelivery} from '../models/NoticeDelivery.js';
import {NoticeOnce} from '../models/NoticeOnce.js';
import {NoticeQueue} from '../models/NoticeQueue.js';
import {NoticeSetting} from '../models/NoticeSetting.js';
import {User} from '../models/User.js';
import {sendNoticeEmail} from './email.js';
import {pushTo} from './push.js';
import {phoneCodesOn, sendSms} from './sms.js';

const SETTINGS_KEY = 'auth:notice-settings';
export const WA_TEMPLATE = () => env('WHATSAPP_NOTICE_TEMPLATE', 'pirento_update');

/** Every event with the channels in force: admin's choice over the defaults. Cached a minute. */
export async function eventSettings() {
  const rows = await cached(SETTINGS_KEY, 60, () => NoticeSetting.find().lean());
  return NOTICE_EVENTS.map((e) => {
    const row = rows.find((r) => r._id === e.id);
    return {...e, channels: {...e.channels, ...(row?.channels ?? {})}, changed: Boolean(row)};
  });
}
export const forgetSettings = () => forget(SETTINGS_KEY);

/** Whether a channel can send at all on this server. */
export const channelReady = () => ({
  dashboard: true,
  email: Boolean(process.env.SMTP_URL) || process.env.NODE_ENV !== 'production',
  sms: phoneCodesOn(),
  whatsapp: whatsappOn(),
});

/**
 * Which channels this notice goes on for this person, and why each other one does not: {channel: true | reason}.
 * Pure, so it is tested on its own.
 */
export function plan(event, settings, user, ready) {
  const prefs = user.noticePrefs ?? {};
  const muted = (prefs.muted ?? []).includes(event.product) && !event.important;
  const out = {};
  for (const c of NOTICE_CHANNELS) {
    if (!settings.channels[c]) out[c] = 'off for this event';
    else if (!ready[c]) out[c] = 'channel not set up';
    else if (c === 'dashboard') out[c] = true;
    else if ((c === 'sms' || c === 'whatsapp') && event.staff && !event.critical) {
      out[c] = 'the team gets the bell and email';
    } else if ((c === 'sms' || c === 'whatsapp') && !user.phone) out[c] = 'no mobile on the account';
    else if (c === 'whatsapp' && !prefs.whatsapp) out[c] = 'not opted in to WhatsApp';
    else if (muted) out[c] = 'product muted';
    else if (!event.important && prefs[c] === false) out[c] = 'switched off by the person';
    else out[c] = true;
  }
  return out;
}

const log = (rows) => NoticeDelivery.insertMany(rows).catch((err) => console.error('notice log', err.message));
const site = () => (process.env.SITE_URL ?? 'https://pirento.com').replace(/\/$/, '');

/** The three outside channels for one person and one rendered notice. */
const senders = (user, r) => ({
  email: () => sendNoticeEmail(user.email, r.dashboard),
  sms: () => sendSms(user.phone, r.sms),
  whatsapp: () => sendWhatsApp(user.phone, {template: WA_TEMPLATE(), params: r.whatsapp.template}),
});

/** Sends on one outside channel and returns its log row; a failing channel tells the superadmins (once an hour). */
async function sendOn(channel, send, base, event) {
  try {
    const ref = await send();
    return {...base, channel, status: 'sent', ref: typeof ref === 'string' ? ref : ''};
  } catch (err) {
    if (event.id !== 'system.alert') alertTeamHere(channel, err.message);
    return {...base, channel, status: 'failed', reason: String(err.message).slice(0, 200)};
  }
}

// Quiet hours hold texts in production; elsewhere (tests, previews) they go at once. NOTICE_QUIET_HOURS=on|off says.
const quietOn = () =>
  (process.env.NOTICE_QUIET_HOURS ?? (process.env.NODE_ENV === 'production' ? 'on' : 'off')) === 'on';

/**
 * Sends a notice row ({userId, event, brand, label, big, note, link, key}) to a user document. A text that is not
 * important and falls in quiet hours is queued for the morning (sweepQueue); `now: false` sends it at once (a test).
 */
export async function deliver(user, row, {now = new Date()} = {}) {
  const event = noticeEvent(row.event);
  const settings = (await eventSettings()).find((e) => e.id === event.id);
  const route = plan(event, settings, user, channelReady());
  const r = renderNotice(row, site());
  const notice =
    route.dashboard === true
      ? await Notice.create({...r.dashboard, userId: row.userId, event: event.id, key: row.key || undefined})
      : null;
  const base = {noticeId: notice ? String(notice._id) : undefined, userId: row.userId, event: event.id};
  const rows = [
    {...base, channel: 'dashboard', status: notice ? 'sent' : 'skipped', reason: notice ? '' : route.dashboard},
  ];
  const wait = !now || !quietOn() || event.important || event.critical ? null : quietUntil(now);
  // A bell notice also wakes the person's browsers that allowed push (not in quiet hours unless it matters).
  if (notice && !wait) pushTo(row.userId).catch(() => {});
  const send = senders(user, r);
  await Promise.all(
    Object.keys(send).map(async (channel) => {
      if (route[channel] !== true) return rows.push({...base, channel, status: 'skipped', reason: route[channel]});
      if (wait && channel !== 'email') {
        const {event: e, brand, label, big, note, link} = row;
        await NoticeQueue.create({...base, channel, row: {event: e, brand, label, big, note, link}, sendAt: wait});
        return rows.push({...base, channel, status: 'queued', reason: 'quiet hours: goes at 08:00 India time'});
      }
      rows.push(await sendOn(channel, send[channel], base, event));
    }),
  );
  log(rows);
  return {notice, route};
}

/** Sends the texts quiet hours held back, once their time comes; each is claimed by deleting it, so it goes once. */
export async function sweepQueue(now = new Date()) {
  for (let i = 0; i < 200; i++) {
    const q = await NoticeQueue.findOneAndDelete({sendAt: {$lte: now}}, {sort: {sendAt: 1}});
    if (!q) return;
    const user = await User.findById(q.userId).lean();
    const base = {noticeId: q.noticeId, userId: q.userId, event: q.row.event};
    if (!user || user.suspended || user.email.endsWith('.invalid')) continue;
    // Choices may have changed overnight: plan again for this one channel.
    const event = noticeEvent(q.row.event);
    const settings = (await eventSettings()).find((e) => e.id === event.id);
    const ok = plan(event, settings, user, channelReady())[q.channel];
    if (ok !== true) {
      log([{...base, channel: q.channel, status: 'skipped', reason: ok}]);
      continue;
    }
    log([await sendOn(q.channel, senders(user, renderNotice(q.row, site()))[q.channel], base, event)]);
  }
}

/** True the first time a key is asked for, false ever after (until it is forgotten, 40 days on). */
export async function takeOnce(key) {
  if (!key) return true;
  try {
    await NoticeOnce.create({_id: String(key).slice(0, 200)});
    return true;
  } catch (err) {
    if (err.code === 11000) return false;
    throw err;
  }
}

/**
 * One notice to every staffer whose role works `area`; operations staff limited to some products get it only for
 * theirs. Returns how many it went to.
 */
export async function toStaff(area, row) {
  if (!ACCESS[area]) throw new Error(`No admin area "${area}"`);
  const roles = ACCESS[area].filter((r) => !NO_TEAM_NOTICES.includes(r));
  const team = await User.find({role: {$in: roles}, suspended: {$ne: true}}).lean();
  const mine = team.filter(
    (u) => !(u.role === 'staff' && u.products?.length && row.product && !u.products.includes(row.product)),
  );
  await Promise.all(
    mine.map((u) =>
      deliver(u, {...row, userId: String(u._id)}).catch((err) => console.error('staff notice', row.event, err.message)),
    ),
  );
  return mine.length;
}

/** A failing channel, told to the superadmins from here (the centre does not call itself over the network). */
function alertTeamHere(channel, message) {
  const source = {email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp'}[channel] ?? channel;
  const once = `alert-${source}-${new Date().toISOString().slice(0, 13)}`;
  takeOnce(once)
    .then((first) =>
      first
        ? toStaff('notices', {
            event: 'system.alert',
            brand: 'Pirento admin',
            label: source,
            big: 'Not sending',
            note: `Notices on ${source} are failing: ${String(message).slice(0, 300)}`,
            link: '/admin/notifications?tab=log',
          })
        : null,
    )
    .catch((err) => console.error('alert lost', source, err.message));
}

const maskTo = ({email, phone}) =>
  [email && `${email.slice(0, 2)}•••@${email.split('@')[1] ?? ''}`, phone && `+91 ••••• •${String(phone).slice(-4)}`]
    .filter(Boolean)
    .join(' · ');

/**
 * A system message on fixed channels, to an address or mobile that may have no account (a business's first
 * password, a sign-in link, a nominee's text): rendered like every notice and logged in the same delivery log.
 * `strict` throws when a channel fails, for flows that must undo themselves (a new account whose password email
 * did not go). Returns which channels went.
 */
export async function sendDirect(to, row, {channels, strict = false} = {}) {
  const event = noticeEvent(row.event);
  const use = channels ?? NOTICE_CHANNELS.filter((c) => c !== 'dashboard' && event.channels[c]);
  const r = renderNotice(row, site());
  const sends = {
    email: to.email && (() => sendNoticeEmail(to.email, r.dashboard)),
    sms: to.phone && (() => sendSms(to.phone, r.sms)),
    whatsapp: to.phone && (() => sendWhatsApp(to.phone, {template: WA_TEMPLATE(), params: r.whatsapp.template})),
  };
  const base = {userId: to.userId, event: event.id, to: maskTo(to)};
  const rows = [];
  const sent = {};
  let failure;
  for (const channel of use) {
    if (!sends[channel]) {
      rows.push({...base, channel, status: 'skipped', reason: 'no address for this channel'});
      continue;
    }
    try {
      const ref = await sends[channel]();
      sent[channel] = true;
      rows.push({...base, channel, status: 'sent', ref: typeof ref === 'string' ? ref : ''});
    } catch (err) {
      failure ??= err;
      rows.push({...base, channel, status: 'failed', reason: String(err.message).slice(0, 200)});
    }
  }
  log(rows);
  if (strict && failure) throw failure;
  return sent;
}
