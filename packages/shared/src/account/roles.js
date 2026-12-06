// Staff roles and the admin areas each may work: one list for the services' guards and the admin's menu and team form.

/** Every staff role, as the team form offers them. `customer` is the only other role. */
export const STAFF_ROLES = [
  {id: 'superadmin', label: 'Super admin', about: 'Everything: settings, prices, new services, releases.'},
  {id: 'staff', label: 'Operations staff', about: 'Orders, Bharat ID, shipments and every product desk.'},
  {id: 'finance', label: 'Finance', about: 'Payments, invoices, withdrawals, coupons, prices and partners.'},
  {id: 'support', label: 'Support', about: 'Tickets, WhatsApp chats, enquiries and Vault cases.'},
  {id: 'lead', label: 'Team lead', about: 'Sees every order and ticket and hands them out. No money or settings.'},
  {id: 'kyc', label: 'Bharat ID reviewer', about: 'Bharat ID applications, upgrades, changes, centres and businesses.'},
  {id: 'warehouse', label: 'Warehouse', about: 'Parcels, labels and Giftox stock. No accounts or money.'},
  {id: 'collections', label: 'Collections', about: 'Pirento Capital bills to chase: calls, notes, trying again.'},
  {id: 'expert', label: 'Legal expert', about: 'Only the orders handed to them: messages, documents, the work.'},
  {id: 'editor', label: 'Content editor', about: 'Service page words and pictures, Intern courses. No prices.'},
  {id: 'mentor', label: 'Intern mentor', about: 'Their own interns: check-ins, tasks to grade, live classes.'},
  {id: 'auditor', label: 'Auditor', about: 'Reads payments, invoices, partners and the audit trail. Changes nothing.'},
];

export const STAFF = STAFF_ROLES.map((r) => r.id);
export const ROLES = ['customer', ...STAFF];
export const roleLabel = (role) => STAFF_ROLES.find((r) => r.id === role)?.label ?? 'Customer';

/** Roles that may read what their areas show but never change anything. */
export const READ_ONLY_ROLES = ['auditor'];
/** Roles left out of an area's team notices: they only see work handed to them, or change nothing. */
export const NO_TEAM_NOTICES = ['auditor', 'expert'];

const OPS = ['staff', 'superadmin'];
const MONEY = ['finance', 'superadmin'];

/**
 * Which staff roles may use each area. Services guard their staff routes with `requireRole(...ACCESS.orders)`;
 * the admin sidebar (apps/web adminNav.js) reads the same lists.
 */
export const ACCESS = {
  orders: [...OPS, 'finance', 'lead', 'expert'], // experts only open orders handed to them
  identity: [...OPS, 'lead', 'kyc'],
  business: [...OPS, 'kyc'], // Bharat ID for Business requests and live approvals
  enrol: STAFF.filter((r) => !READ_ONLY_ROLES.includes(r)), // any staffer may start a Bharat ID for someone
  support: ['support', ...OPS, 'lead'],
  users: ['support', ...MONEY, 'lead'],
  payments: [...MONEY, 'auditor'],
  learning: [...OPS, 'editor'], // Intern courses and lessons
  partners: [...MONEY, 'auditor'],
  audit: ['superadmin', 'auditor'],
  system: ['superadmin'], // service health, timed jobs and the kill switches
  numbers: ['superadmin', 'finance', 'lead', 'auditor'], // the funnel, the team's work and ticket ratings (money: payments)
  coupons: MONEY,
  pricing: MONEY,
  catalog: ['superadmin'], // new services and packages, and the questions services ask
  content: ['superadmin', 'editor'], // a service page's words and pictures
  accounts: ['superadmin'], // deletion requests, site settings
  openings: [...OPS, 'lead'], // Intern openings, companies, colleges, paid work
  mentoring: [...OPS, 'lead', 'mentor'], // Intern programme: places, tasks, classes, check-ins (mentors: their own)
  booking: [...OPS, 'lead'], // placing an order for a customer
  ai: ['support', ...OPS, 'lead'], // Pirento AI: usage, knowledge base, feedback (settings and plans: superadmin)
  vault: ['support', ...OPS, 'lead'], // Vault legacy cases: calls to the nominee, the death certificate
  vaultRelease: ['superadmin'], // releasing a vault to its nominee
  shipping: [...OPS, 'lead', 'warehouse'], // Blue Dart shipments: book, track, print
  giftox: [...OPS, 'finance', 'lead', 'warehouse'], // Giftox stock, items, vendors (prices: ACCESS.pricing)
  notices: ['superadmin'], // which channels each notification uses, the delivery log
  whatsapp: ['support', ...OPS, 'lead'], // the WhatsApp inbox: chats the bot hands over
  capital: [...OPS, 'finance'], // Pirento Capital: shops, profiles, bills, defaults, insurance
  collections: [...OPS, 'finance', 'collections'], // Capital bills to chase: the collections queue and call notes
  capitalSettings: MONEY, // Pirento Capital fees and limits
  black: [...OPS, 'finance'], // Pirento Black: documents, filings to review, audit sign-off
};

/** Roles that see all of the team's orders and tickets, not only theirs and nobody's. */
export const SEES_ALL_WORK = ['superadmin', 'finance', 'lead'];
/** Roles that may hand an order or ticket to someone else. */
export const HANDS_OUT_WORK = ['superadmin', 'lead'];
