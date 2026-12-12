// The grievance desk (support service, /grievance): what a complaint is about and how long the team has. The
// times follow the IT Rules 2021 (acknowledge in 24 hours, resolve in 15 days), the tighter of those and the
// Consumer Protection (E-Commerce) Rules 2020 (48 hours, one month). LAUNCH_CHECKS has a lawyer confirm them.
export const GRIEVANCE = {ackHours: 24, resolveDays: 15};

export const GRIEVANCE_TOPICS = [
  {id: 'order', label: 'An order, payment or refund'},
  {id: 'account', label: 'My account or my data'},
  {id: 'bharat-id', label: 'My Bharat ID'},
  {id: 'content', label: 'Something on the site'},
  {id: 'staff', label: 'How the team treated me'},
  {id: 'other', label: 'Something else'},
];
export const GRIEVANCE_TOPIC_IDS = GRIEVANCE_TOPICS.map((t) => t.id);

/** received → acknowledged → resolved | rejected; a received one may be resolved at once. */
export const GRIEVANCE_STATUSES = ['received', 'acknowledged', 'resolved', 'rejected'];
export const GRIEVANCE_MOVES = {
  acknowledge: {from: ['received'], to: 'acknowledged'},
  resolve: {from: ['received', 'acknowledged'], to: 'resolved'},
  reject: {from: ['received', 'acknowledged'], to: 'rejected'},
};

const HOUR = 3_600_000;
export const grievanceDue = (createdAt) => ({
  ackDueAt: new Date(new Date(createdAt).getTime() + GRIEVANCE.ackHours * HOUR),
  dueAt: new Date(new Date(createdAt).getTime() + GRIEVANCE.resolveDays * 24 * HOUR),
});
