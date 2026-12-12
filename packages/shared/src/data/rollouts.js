// Gradual rollouts: a feature a superadmin opens step by step in admin → System (off, the team only, a share of
// people, everyone) without a deploy. Kept in catalog `Settings.rollouts`; a feature with no setting is open to all,
// so adding one here changes nothing until someone narrows it.

export const ROLLOUTS = [
  {
    id: 'ai-actions',
    label: 'Pirento AI action cards',
    about: 'The Confirm cards under an answer (book, job alert, freeze).',
  },
  {id: 'hindi', label: 'Hindi switch', about: 'The हिन्दी button in the footer, for the menus and footer.'},
];
export const ROLLOUT_IDS = ROLLOUTS.map((r) => r.id);
export const ROLLOUT_MODES = ['off', 'staff', 'some', 'all'];

/** 0–99 from the feature and the person, the same on browser and server, so a person stays in or out. */
export function bucketOf(id, userId) {
  let h = 2166136261; // FNV-1a
  for (const ch of `${id}:${userId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h % 100;
}

/**
 * Whether `id` is open to this person. `settings` is the list kept in catalog ({id, mode, percent}); `who` is
 * {userId, staff}. 'some' opens it to `percent` of signed-in people and to the team; signed-out visitors wait for 'all'.
 */
export function rolledOut(settings, id, {userId, staff} = {}) {
  const s = settings?.find((r) => r.id === id);
  if (!s || s.mode === 'all') return true;
  if (s.mode === 'off') return false;
  if (staff) return true;
  return s.mode === 'some' && Boolean(userId) && bucketOf(id, userId) < (s.percent ?? 0);
}
