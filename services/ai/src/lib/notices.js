// Every notice Pirento AI sends, worded once: plans renewed, not renewed or ending, today's answers used up, and
// lessons waiting for the team to approve. None of these ever fails the caller.
import {indiaDay, notify, notifyStaff} from '@pirento/shared/server';

const toPerson = (userId, row) => notify(userId, {brand: 'Pirento AI', link: '/ai/dashboard/plans', ...row});
const dateOf = (d) => new Date(d).toISOString().slice(0, 10);

export const planRenewed = (sub, until) =>
  toPerson(sub.userId, {
    event: 'ai.plan',
    label: `${sub.name} plan`,
    big: 'Renewed',
    note: `Paid from your wallet; it now runs until ${dateOf(until)}.`,
  });

export const planNotRenewed = (sub, reason) =>
  toPerson(sub.userId, {
    event: 'ai.plan',
    label: `${sub.name} plan`,
    big: 'Could not renew',
    note: `${reason}. Auto-renew is now off; renew from Pirento AI → Plans when you are ready.`,
  });

export const planEnding = (sub) =>
  toPerson(sub.userId, {
    event: 'ai.expiring',
    label: `${sub.name} plan`,
    big: 'Ends in 3 days',
    note: `It ends on ${dateOf(sub.until)}. Buy it again, or turn on auto-renew in Plans.`,
    once: `ai-ending-${sub._id}-${dateOf(sub.until)}`,
  });

export const limitReached = (userId) =>
  toPerson(userId, {
    event: 'ai.limit',
    label: 'Today',
    big: 'Answers used up',
    note: 'More tomorrow, or get a plan for more answers a day.',
    once: `ai-limit-${userId}-${indiaDay()}`,
  });

/** After the daily learning run: lessons the team should read. */
export const lessonsToApprove = (count) =>
  notifyStaff('ai', {
    event: 'staff.ai-lessons',
    label: 'Pirento AI',
    big: `${count} lesson${count === 1 ? '' : 's'} proposed`,
    note: 'From this week’s answers rated down and failures. Approve, edit or reject them in Learning.',
    link: '/admin/ai',
    once: `ai-lessons-${indiaDay()}`,
  });
