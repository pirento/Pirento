// Pirento Intern's growth rules, shared by the browser and the learning service: points, the daily streak and
// badges counted from what an intern already did, the portfolio handle, the LinkedIn "add certification" link,
// and which openings a job alert matches.

/** Points for each thing done; counted from the records, never stored, so they cannot drift. */
export const POINTS = {lesson: 2, task: 10, classJoined: 5, exam: 50, work: 30, internship: 100};

/** Badges: each a rule over the counts. */
export const BADGES = [
  {id: 'first-lesson', name: 'First lesson', test: (c) => c.lessons >= 1},
  {id: 'ten-lessons', name: '10 lessons', test: (c) => c.lessons >= 10},
  {id: 'exam-passed', name: 'Exam passed', test: (c) => c.exams >= 1},
  {id: 'week-streak', name: '7-day streak', test: (c) => c.best >= 7},
  {id: 'month-streak', name: '30-day streak', test: (c) => c.best >= 30},
  {id: 'paid-work', name: 'First paid work', test: (c) => c.work >= 1},
  {id: 'regular', name: '10 classes joined', test: (c) => c.classes >= 10},
  {id: 'intern', name: 'Internship done', test: (c) => c.internships >= 1},
];

/** Points and badges from counts {lessons, tasks, classes, exams, work, internships, best}. */
export function standingOf(c) {
  const points =
    c.lessons * POINTS.lesson +
    c.tasks * POINTS.task +
    c.classes * POINTS.classJoined +
    c.exams * POINTS.exam +
    c.work * POINTS.work +
    c.internships * POINTS.internship;
  return {points, badges: BADGES.filter((b) => b.test(c)).map(({id, name}) => ({id, name}))};
}

const DAY = 86_400_000;
const dayNo = (d) => Math.floor(Date.parse(`${d}T00:00:00Z`) / DAY);

/**
 * The current and best run of days with something done, from India dates (YYYY-MM-DD). Today without activity
 * yet does not break the run (it counts from yesterday).
 */
export function streakOf(days, today) {
  const set = [...new Set(days)].map(dayNo).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < set.length; i++) {
    run = i && set[i] === set[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const have = new Set(set);
  let current = 0;
  let d = dayNo(today);
  if (!have.has(d)) d -= 1;
  while (have.has(d)) {
    current += 1;
    d -= 1;
  }
  return {current, best};
}

/** A public name: first name and the last name's initial. */
export const shortName = (full) => {
  const parts = String(full ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)[0]}.` : (parts[0] ?? 'Intern');
};

/** A portfolio handle: 3–30 lower-case letters, digits and hyphens, not starting or ending with a hyphen. */
export const handleProblem = (h) =>
  /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/.test(String(h ?? '')) ? '' : 'Use 3–30 small letters, digits or hyphens';

/** LinkedIn's "Add licence or certification" link, filled with a Pirento Intern certificate. */
export function linkedInUrl(cert, site = 'https://pirento.com') {
  const issued = new Date(cert.issuedAt);
  const q = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: cert.trackName ?? cert.track,
    organizationName: 'Pirento',
    issueYear: String(issued.getUTCFullYear()),
    issueMonth: String(issued.getUTCMonth() + 1),
    certUrl: `${site}/verify/${cert.code}`,
    certId: cert.code,
  });
  return `https://www.linkedin.com/profile/add?${q}`;
}

/** Whether an open opening fits a job alert (every field the alert sets must match). */
export function alertMatches(alert, opening) {
  if (alert.track && opening.track !== alert.track) return false;
  if (alert.mode && opening.mode !== alert.mode) return false;
  if (alert.kind && opening.kind !== alert.kind) return false;
  const words = String(alert.keyword ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const text = `${opening.title} ${opening.description} ${opening.location} ${opening.company ?? ''}`.toLowerCase();
  return words.every((w) => text.includes(w));
}
