// The team's first-answer target for a support ticket, by its priority: the queue's "Late" filter, admin → Numbers
// and the late notice all read it. Team targets only, never promised to customers.
export const FIRST_REPLY_HOURS = {high: 4, medium: 12, low: 24};

const HOUR = 3_600_000;
export const replyDueAt = (t) =>
  new Date(new Date(t.createdAt).getTime() + (FIRST_REPLY_HOURS[t.priority] ?? 12) * HOUR);

/** 'met' or 'missed' once answered; 'due' or 'late' while the first answer is still owed. */
export function replyState(t, now = new Date()) {
  const due = replyDueAt(t);
  if (t.firstReplyAt) return new Date(t.firstReplyAt) <= due ? 'met' : 'missed';
  return now > due ? 'late' : 'due';
}
