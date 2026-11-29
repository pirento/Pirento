// How a service tells someone something happened. Every message goes to the auth service's notification centre,
// which keeps it for the dashboard bell and sends it on the channels admin and the person chose (see
// services/auth/src/lib/notices.js). None of these ever fail the request that caused them: a lost notice is logged.
import {env} from './env.js';
import {callService} from './internal.js';

const authUrl = () => env('AUTH_URL', 'http://127.0.0.1:4001');
const lost = (what) => (err) => console.error('notice lost', what, err.message);

/**
 * To one person. `event` is one of NOTICE_EVENTS (data/notices.js); `link` is the page it is about. `once` is a key
 * that is delivered at most once across every copy of every service (a daily reminder: `ai-limit-<user>-<day>`).
 */
export function notify(userId, {event = 'general', brand = 'Pirento', label, big, note, link = '', once}) {
  const row = {userId: String(userId), event, brand, label, big, note, link, ...(once && {once})};
  return callService(authUrl(), '/internal/notify', row).catch(lost(label));
}

/**
 * To the team: every staffer whose role works `area` (a key of ACCESS), and for operations staff limited to some
 * products, only when `product` is one of theirs. `key` names the piece of work, so clearStaffNotices(key) takes the
 * notice out of everyone's bell once someone has taken it; `once` works as in notify.
 */
export function notifyStaff(area, {event, brand = 'Pirento admin', label, big, note, link = '', product, key, once}) {
  const row = {area, event, brand, label, big, note, link, product, key, once};
  return callService(authUrl(), '/internal/notify-staff', row).catch(lost(label));
}

/** Takes the team's notices about one piece of work out of their bells (someone took it, or it is done). */
export function clearStaffNotices(key) {
  return callService(authUrl(), '/internal/notice-clear', {key: String(key)}).catch(lost(key));
}

/**
 * Tells the superadmins an outside service or a channel is failing (Razorpay, Digio, Blue Dart, WhatsApp, email,
 * SMS): one alert per source an hour, however many copies see the failure.
 */
export function alertTeam(source, note) {
  const hour = new Date().toISOString().slice(0, 13);
  return notifyStaff('notices', {
    event: 'system.alert',
    label: source,
    big: 'Not working',
    note: String(note).slice(0, 500),
    link: '/admin/notifications?tab=log',
    once: `alert-${source}-${hour}`,
  });
}
