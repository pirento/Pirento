// India's calendar date (UTC+5:30, no daylight saving) as YYYY-MM-DD: the day daily limits and daily jobs count by,
// the same on every server whatever its own clock zone.
export const indiaDay = (d = new Date()) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
