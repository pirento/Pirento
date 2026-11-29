// India's calendar (UTC+5:30, no daylight saving): the day daily limits and jobs count by, and last month for monthly
// ones, the same on every server whatever its own clock zone.
export const indiaDay = (d = new Date()) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** Last month in India: its name (YYYY-MM) and its bounds as instants, [from, to). */
export function lastIndiaMonth(now = new Date()) {
  const [y, m] = indiaDay(now).split('-').map(Number);
  const [py, pm] = m === 1 ? [y - 1, 12] : [y, m - 1];
  const pad = (n) => String(n).padStart(2, '0');
  return {
    month: `${py}-${pad(pm)}`,
    from: new Date(`${py}-${pad(pm)}-01T00:00:00+05:30`),
    to: new Date(`${y}-${pad(m)}-01T00:00:00+05:30`),
  };
}
