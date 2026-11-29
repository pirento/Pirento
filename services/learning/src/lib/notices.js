// Every notice Pirento Intern sends, worded once: to applicants and interns (applications, internship tasks, exams,
// the programme, live classes, practice tasks, paid work and its pay), to companies (their page, openings and new
// applicants), and to the team (companies and openings to review, pay that failed). None ever fails the caller.
import {clearStaffNotices, notify, notifyStaff} from '@pirento/shared/server';

const BRAND = 'Pirento Intern';
const DASH = 'Open Pirento Intern → Internships to see it.';
const rupees = (paise) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
const when = (d) =>
  new Date(d).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'});

const toPerson = (userId, link, row) => notify(userId, {brand: BRAND, link: `/intern/dashboard${link}`, ...row});

// ── Applicants and internships ──

/** What each move tells the applicant. */
const MOVED = {
  shortlisted: () => ['You are shortlisted', 'The team liked your application. Next comes an interview or an offer.'],
  interview: (a) => [
    'Interview set',
    `${when(a.interview.at)}${a.interview.link ? ` · ${a.interview.link}` : ''}. ${DASH}`,
  ],
  offered: () => ['You have an offer', `Accept or decline it from your dashboard. ${DASH}`],
  declined: () => ['Not this time', 'Thank you for applying. Other openings are on Pirento Intern.'],
  completed: (a) => ['Internship complete', `Your certificate ${a.certificateCode} is ready. ${DASH}`],
};

export function applicationMoved(doc, to) {
  const [big, note] = MOVED[to](doc);
  return toPerson(doc.userId, '/internships', {event: 'intern.application', label: 'Your application', big, note});
}

export const internshipTask = (doc, title) =>
  toPerson(doc.userId, '/internships', {
    event: 'intern.application',
    label: 'Your internship',
    big: 'A new task',
    note: `${title}. ${DASH}`,
  });

export const internshipTaskReviewed = (doc, task, status, feedback) =>
  toPerson(doc.userId, '/internships', {
    event: 'intern.application',
    label: 'Your internship',
    big: status === 'approved' ? 'Task approved' : 'Task needs another go',
    note: `${task.title}${feedback ? `: ${feedback}` : ''}`,
  });

// ── Exams and the programme ──

export const examResult = (userId, trackName, percent, passed) =>
  toPerson(userId, '/exams', {
    event: 'intern.exam',
    label: trackName ?? 'Your exam',
    big: passed ? `Passed · ${percent}%` : `Not passed · ${percent}%`,
    note: passed ? 'Your certificate is ready in Pirento Intern.' : 'Study the lessons and try again.',
  });

export const programmeFinished = (e, done) =>
  toPerson(e.userId, '/programme', {
    event: 'intern.programme',
    label: `${e.months}-month programme`,
    big: `Finished · ${done.score.total}%`,
    note: done.certificateCode
      ? `Your certificate ${done.certificateCode} is ready.`
      : 'Open Pirento Intern to see your mark.',
  });

export const programmeEnding = (e) =>
  toPerson(e.userId, '/programme', {
    event: 'intern.ending',
    label: `${e.months}-month programme`,
    big: 'Ends in 7 days',
    note: `It ends on ${when(e.endsAt)}. Finish your tasks and paid work before then.`,
    once: `programme-ending-${e._id}`,
  });

export const taskGraded = (doc) =>
  toPerson(doc.userId, '/tasks', {
    event: 'intern.programme',
    label: doc.title,
    big: `Graded · ${doc.grade}/100`,
    note: doc.feedback,
  });

export const taskDue = (a) =>
  toPerson(a.userId, '/tasks', {
    event: 'intern.due',
    label: a.title,
    big: 'Due within a day',
    note: `Send it before ${when(a.due)}.`,
    once: `task-due-${a._id}`,
  });

export const classSoon = (userId, c) =>
  toPerson(userId, '/classes', {
    event: 'intern.class',
    label: 'Live class',
    big: 'Starts in 15 minutes',
    note: `${c.title}, ${when(c.startsAt)}. Join from Pirento Intern so it counts.`,
    once: `class-${c._id}-${userId}`,
  });

// ── Paid work ──

export const workAssigned = (userId, doc) =>
  toPerson(userId, '/work', {
    event: 'intern.work',
    label: doc.title,
    big: 'New paid work for you',
    note: `${rupees(doc.pay)} on approval. Open Pirento Intern → Work.`,
  });

export const workReviewed = (doc, status, feedback) =>
  toPerson(doc.assignee.userId, '/work', {
    event: 'intern.work',
    label: doc.title,
    big: status === 'approved' ? 'Approved' : 'Needs another go',
    note: feedback,
  });

export const workPaid = (doc) =>
  toPerson(doc.assignee.userId, '/work', {
    event: 'intern.paid',
    label: doc.title,
    big: `${rupees(doc.pay)} paid`,
    note: 'It is in your Pirento wallet.',
    once: `work-paid-${doc._id}`,
  });

export const workPayFailed = (doc, reason) =>
  notifyStaff('payments', {
    event: 'staff.money-failed',
    label: doc.title,
    big: 'Intern pay not sent',
    note: `${rupees(doc.pay)} to ${doc.assignee.email}: ${reason}. Use "Pay again" on the work.`,
    link: '/admin/intern-work',
  });

// ── Companies ──

export const openingReviewed = (employer, doc, review) =>
  toPerson(employer.userId, '/company', {
    event: 'intern.opening',
    label: doc.title,
    big: review === 'approved' ? 'Your opening is live' : 'Your opening was not approved',
    note: review === 'approved' ? 'People can apply now.' : 'Edit it from your company page and send it again.',
  });

const DECISION = {
  approved: ['Your company is approved', 'Post your first internship from Pirento Intern → Company.'],
  rejected: ['Your company request was not approved', ''],
  suspended: ['Your company page is paused', 'Its openings are closed for now. Write to support to talk about it.'],
};

export function companyDecided(doc, note) {
  const [big, standard] = DECISION[doc.status];
  return toPerson(doc.userId, '/company', {event: 'intern.opening', label: doc.company, big, note: note || standard});
}

export const newApplicant = (employer, opening, name) =>
  toPerson(employer.userId, '/company', {
    event: 'intern.applicant',
    label: opening.title,
    big: 'New application',
    note: `${name || 'Someone'} applied. Open Pirento Intern → Company to read it.`,
  });

// ── The team ──

export const companyToReview = (doc) =>
  notifyStaff('openings', {
    event: 'staff.intern-review',
    label: doc.company,
    big: 'Wants to post internships',
    note: doc.website ?? doc.email,
    link: '/admin/companies',
    key: `employer-${doc._id}`,
  });

export const openingToReview = (doc) =>
  notifyStaff('openings', {
    event: 'staff.intern-review',
    label: doc.title,
    big: 'Opening to review',
    note: `From ${doc.company}.`,
    link: '/admin/openings',
    key: `opening-${doc._id}`,
  });

/** Decided: out of every reviewer's bell. */
export const reviewed = (key) => clearStaffNotices(key);
