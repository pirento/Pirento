// The "start a business" journey: the steps across Pirento in order, and how far a person is with each, read from
// their own Bharat ID, orders and Capital for Business record. Words live in `startBusiness` (apps/web data/site.js).

/**
 * `kind` says where a step's state comes from: 'bharat-id' (their ID), 'order' (a Legal order for any of `slugs`),
 * 'capital' (their Capital for Business record). `optional` steps are shown but not needed to call the journey done.
 */
export const START_STEPS = [
  {id: 'bharat-id', kind: 'bharat-id', to: '/bharat-id/dashboard'},
  {
    id: 'register',
    kind: 'order',
    slugs: ['sole-proprietorship', 'partnership-firm', 'llp-registration', 'private-limited-company'],
    to: '/legal#compare',
  },
  {id: 'gst', kind: 'order', slugs: ['gst-registration'], to: '/services/gst-registration'},
  {id: 'udyam', kind: 'order', slugs: ['udyam-msme'], to: '/services/udyam-msme'},
  {
    id: 'trademark',
    kind: 'order',
    slugs: ['trademark-registration'],
    to: '/services/trademark-registration',
    optional: true,
  },
  {id: 'accounts', kind: 'order', slugs: ['accounting', 'talk-to-ca'], to: '/services/talk-to-ca'},
  {id: 'capital', kind: 'capital', to: '/capital/business', optional: true},
];

const ORDER_RANK = {completed: 'done', in_progress: 'started', paid: 'started'};

/** 'done', 'started' or 'todo' for one step, from what the person has (any part may be missing: signed out). */
export function stepState(step, {idStatus, orders = [], shopStatus} = {}) {
  if (step.kind === 'bharat-id') {
    if (idStatus === 'approved') return 'done';
    return idStatus && idStatus !== 'none' ? 'started' : 'todo';
  }
  if (step.kind === 'capital') {
    if (shopStatus === 'approved') return 'done';
    return shopStatus && shopStatus !== 'rejected' ? 'started' : 'todo';
  }
  const states = orders.filter((o) => step.slugs.includes(o.serviceSlug)).map((o) => ORDER_RANK[o.status]);
  if (states.includes('done')) return 'done';
  return states.includes('started') ? 'started' : 'todo';
}

/** How many of the needed (not optional) steps are done, and how many there are. */
export function journeyProgress(have) {
  const needed = START_STEPS.filter((s) => !s.optional);
  return {done: needed.filter((s) => stepState(s, have) === 'done').length, of: needed.length};
}
