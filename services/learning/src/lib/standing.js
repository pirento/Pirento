// Points, streaks and badges for interns, counted from what they did (lessons finished, practice tasks graded,
// classes joined, exams passed, paid work approved, internships done), never stored, so they cannot drift. The
// leaderboard counts the running programme's interns in one pass of grouped queries.
import {standingOf, streakOf} from '@pirento/shared';
import {indiaDay} from '@pirento/shared/server';
import {Assignment} from '../models/Assignment.js';
import {Attendance} from '../models/Attendance.js';
import {Certificate} from '../models/Certificate.js';
import {Progress} from '../models/Progress.js';
import {Work} from '../models/Work.js';

const grouped = async (Model, match, field = '$userId') => {
  const rows = await Model.aggregate([{$match: match}, {$group: {_id: field, n: {$sum: 1}}}]);
  return new Map(rows.map((r) => [r._id, r.n]));
};

/** Counts per user for `userIds` (bests left at 0: the streak needs each person's dates). */
export async function countsFor(userIds) {
  const ids = {$in: userIds};
  const [lessons, tasks, classes, exams, internships, work] = await Promise.all([
    grouped(Progress, {userId: ids}),
    grouped(Assignment, {userId: ids, status: 'graded'}),
    grouped(Attendance, {userId: ids}),
    grouped(Certificate, {userId: ids, kind: {$in: ['exam', null]}}),
    grouped(Certificate, {userId: ids, kind: 'internship'}),
    grouped(Work, {'assignee.userId': ids, status: 'approved'}, '$assignee.userId'),
  ]);
  return new Map(
    userIds.map((u) => [
      u,
      {
        lessons: lessons.get(u) ?? 0,
        tasks: tasks.get(u) ?? 0,
        classes: classes.get(u) ?? 0,
        exams: exams.get(u) ?? 0,
        internships: internships.get(u) ?? 0,
        work: work.get(u) ?? 0,
        best: 0,
      },
    ]),
  );
}

/** One person's standing: points, badges, and the current and best streak. */
export async function standingFor(userId, now = new Date()) {
  const [counts, done, sent, joined] = await Promise.all([
    countsFor([userId]),
    Progress.find({userId}, {doneAt: 1}).lean(),
    Assignment.find({userId, submittedAt: {$exists: true}}, {submittedAt: 1}).lean(),
    Attendance.find({userId}, {at: 1}).lean(),
  ]);
  const days = [...done.map((d) => d.doneAt), ...sent.map((a) => a.submittedAt), ...joined.map((a) => a.at)]
    .filter(Boolean)
    .map((d) => indiaDay(new Date(d)));
  const streak = streakOf(days, indiaDay(now));
  const c = {...counts.get(userId), best: streak.best};
  return {...standingOf(c), streak, counts: c};
}
