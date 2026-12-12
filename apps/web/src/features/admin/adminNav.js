// The admin sections, and which staff roles may open each one.
// The same list drives the admin sidebar and the admin router, and mirrors
// the role checks each service makes on its own routes.
import {
  Activity,
  BadgeCheck,
  BookOpen,
  Building2,
  Banknote,
  ChartColumn,
  Briefcase,
  ClipboardList,
  CreditCard,
  FilePlus2,
  GraduationCap,
  Handshake,
  Inbox,
  HeartHandshake,
  Landmark,
  LayoutDashboard,
  Mail,
  QrCode,
  Megaphone,
  ScrollText,
  ReceiptText,
  Scale,
  MessageSquareWarning,
  ShieldAlert,
  BellRing,
  Truck,
  SlidersHorizontal,
  TicketPercent,
  Ticket,
  UserCog,
  UserPlus,
  UserX,
  ShoppingBag,
  Sparkles,
  Sprout,
  Users,
  Gift,
  FileStack,
} from 'lucide-react';
import {ACCESS, STAFF} from '@pirento/shared';

export {ROLES, STAFF_ROLES, roleLabel} from '@pirento/shared';

// The roles come from ACCESS in @pirento/shared (account/roles.js): the services enforce it, this only hides links.
const OPS = ['staff', 'superadmin'];
const SUPER = ['superadmin'];

// The sidebar's groups, in this order, like every dashboard's: home first, the daily desk, each area's work, then
// money, people and settings. Within a group, sections keep their order in ADMIN_SECTIONS.
const GROUPS = ['Home', 'Orders and help', 'Bharat ID', 'Products', 'Pirento Intern', 'Money', 'People', 'Settings'];

export const ADMIN_SECTIONS = [
  {
    id: 'overview',
    group: 'Home',
    label: 'Overview',
    icon: LayoutDashboard,
    roles: STAFF,
    intro: 'What needs doing now. Finance, superadmins and team leads also see the numbers for the whole ecosystem.',
  },
  {
    id: 'numbers',
    group: 'Home',
    label: 'Numbers',
    icon: ChartColumn,
    roles: ACCESS.numbers,
    intro: 'How far orders get, revenue by product from invoices, and each staffer’s work and ratings.',
  },
  {
    id: 'my-work',
    group: 'Home',
    label: 'My work',
    icon: ClipboardList,
    roles: [...ACCESS.support, 'expert'],
    intro: 'Everything assigned to you: the orders you are working on and the tickets waiting on you.',
  },
  {
    id: 'book',
    group: 'Orders and help',
    label: 'Book a service',
    icon: FilePlus2,
    roles: ACCESS.booking,
    intro: 'Place an order for a customer, say after a call. It waits in their dashboard and they pay it there.',
  },
  {
    id: 'orders',
    group: 'Orders and help',
    label: 'Orders',
    icon: ShoppingBag,
    roles: ACCESS.orders,
    intro: 'Paid and in-progress orders, oldest first. Take one, move it along, or send the customer a note.',
  },
  {
    id: 'legal-desk',
    group: 'Products',
    label: 'Legal desk',
    icon: Scale,
    roles: ACCESS.orders,
    intro:
      'Pirento Legal: free times for consultations with your call link, the expert profiles customers see on their orders, and ratings after completed orders.',
  },
  {
    id: 'green',
    group: 'Products',
    label: 'Pirento Green',
    icon: Sprout,
    roles: [...OPS, 'finance', 'lead'], // ACCESS.orders without experts: the market's price is here too
    intro:
      'The carbon market (price, open or closed, growth rate per drive, trades) for finance and superadmins; trees sponsored and planted, drive by drive; and the sponsorships still waiting for a planting record.',
  },
  {
    id: 'bharat-id',
    group: 'Bharat ID',
    label: 'Bharat ID review',
    icon: BadgeCheck,
    roles: ACCESS.identity,
    intro:
      'Check the Digio video KYC and the signed declaration, then approve or reject. Suspend or restore issued IDs, and review the changes holders ask for.',
  },
  {
    id: 'enrol',
    group: 'Bharat ID',
    label: 'New Bharat ID',
    icon: UserPlus,
    roles: ACCESS.enrol,
    intro: 'Start a Bharat ID for someone who is not signed in. They finish it from a link sent by email and SMS.',
  },
  {
    id: 'centres',
    group: 'Bharat ID',
    label: 'Enrolment centres',
    icon: QrCode,
    roles: ACCESS.enrol, // ACCESS.identity to make and close
    intro:
      'Places where people start their Bharat ID by scanning a QR. Download each centre’s QR or a poster to print.',
  },
  {
    id: 'business',
    group: 'Bharat ID',
    label: 'Bharat ID for Business',
    icon: Building2,
    roles: ACCESS.business,
    intro:
      'Requests for the Bharat ID API. Approving makes their account and emails the sign-in; live access opens after the company details are checked.',
  },
  {
    id: 'tickets',
    group: 'Orders and help',
    label: 'Tickets',
    icon: Inbox,
    roles: ACCESS.support,
    intro: 'Support tickets waiting on the team. Open one to reply, take it, or add a team note.',
  },
  {
    id: 'enquiries',
    group: 'Orders and help',
    label: 'Enquiries',
    icon: Mail,
    roles: ACCESS.support,
    intro: 'Messages from the contact form on every site. Reply by email or phone, then mark them handled.',
  },
  {
    id: 'grievances',
    group: 'Orders and help',
    label: 'Grievances',
    icon: MessageSquareWarning,
    roles: ACCESS.support,
    intro:
      'Complaints to the grievance officer from /grievance: acknowledge within 24 hours, answer in writing within 15 days. Superadmins name the officer here.',
  },
  {
    id: 'invoices',
    group: 'Money',
    label: 'Invoices',
    icon: ReceiptText,
    roles: ACCESS.payments,
    intro:
      'An invoice is issued by itself for every paid order, with GST worked out from the settings, and a credit note when a paid order is cancelled. Print, export a month for the GST return, and set the tax details.',
  },
  {
    id: 'shipments',
    group: 'Orders and help',
    label: 'Shipments',
    icon: Truck,
    roles: ACCESS.shipping,
    intro:
      'Every parcel sent with Blue Dart: book one for a Giftox order or on its own, and follow it until it arrives. The customer hears each change.',
  },
  {
    id: 'giftox',
    group: 'Products',
    label: 'Giftox',
    icon: Gift,
    roles: ACCESS.giftox, // items and prices: finance and superadmins (ACCESS.pricing)
    intro:
      'Gift boxes on the shelf and who supplies them, the items for a box of your own, mockups to send, people still to give an address, ratings, and bulk prices.',
  },
  {
    id: 'black',
    group: 'Products',
    label: 'Pirento Black',
    icon: FileStack,
    roles: ACCESS.black, // prices and e-stamps: finance and superadmins (ACCESS.pricing)
    intro:
      'Documents people make with Pirento AI, CAs, advocates and tax professionals to check, their daily bills, and the prices of documents, e-stamps and work for clients.',
  },
  {
    id: 'vault',
    group: 'Products',
    label: 'Pirento Vault',
    icon: HeartHandshake,
    roles: ACCESS.vault, // releasing: superadmin only (ACCESS.vaultRelease)
    intro:
      'Legacy plans that need the team: call the nominee, check the death certificate, release (superadmins), and help claim insurance. Never what is inside a vault.',
  },
  {
    id: 'openings',
    group: 'Pirento Intern',
    label: 'Openings',
    icon: Megaphone,
    roles: ACCESS.openings,
    intro:
      'Internships and jobs on the Pirento Intern site: post your own, approve what companies post, and take each applicant from shortlist to interview, offer, tasks and certificate.',
  },
  {
    id: 'companies',
    group: 'Pirento Intern',
    label: 'Intern companies',
    icon: Building2,
    roles: ACCESS.openings,
    intro: 'Companies asking to post internships. Approve them first; each opening they post is reviewed again.',
  },
  {
    id: 'capital',
    group: 'Products',
    label: 'Pirento Capital',
    icon: Landmark,
    roles: ACCESS.collections, // collections staff see only the Collections tab; settings: ACCESS.capitalSettings
    intro:
      'Businesses that give udhar on a Bharat ID: check their company and GST details, approve or pause them, follow bills and defaults, check insurance policies, and set fees and limits.',
  },
  {
    id: 'users',
    group: 'People',
    label: 'Users',
    icon: Users,
    roles: ACCESS.users,
    intro: 'Find any account. Open one to see its orders, wallet and Bharat ID.',
  },
  {
    id: 'team',
    group: 'People',
    label: 'Team',
    icon: UserCog,
    roles: SUPER,
    intro: 'Everyone with a staff role, the products they work on, and their open orders.',
  },
  {
    id: 'deletions',
    group: 'People',
    label: 'Account deletions',
    icon: UserX,
    roles: ACCESS.accounts,
    intro: 'People who asked to delete their account. Approving forgets them across every service.',
  },
  {
    id: 'payments',
    group: 'Money',
    label: 'Payments',
    icon: CreditCard,
    roles: ACCESS.payments,
    intro: 'Every wallet movement across all accounts.',
  },
  {
    id: 'disputes',
    group: 'Money',
    label: 'Disputes',
    icon: ShieldAlert,
    roles: ACCESS.payments,
    intro:
      'Card and UPI payments a customer disputed with their bank, from Razorpay. Answer in Razorpay’s dashboard before the date shown; the order’s record downloads here.',
  },
  {
    id: 'reconcile',
    group: 'Money',
    label: 'Reconcile',
    icon: Scale,
    roles: ACCESS.payments,
    intro:
      'Each India day, every captured Razorpay payment matched to an order or a wallet top-up. Anything unmatched waits here to be looked at.',
  },
  {
    id: 'withdrawals',
    group: 'Money',
    label: 'Withdrawals',
    icon: Banknote,
    roles: ACCESS.payments,
    intro:
      'Customers asking to take wallet money out. Send it through RazorpayX when it is set up, or by UPI yourself and mark it paid with the UTR.',
  },
  {
    id: 'coupons',
    group: 'Money',
    label: 'Discount codes',
    icon: TicketPercent,
    roles: ACCESS.coupons,
    intro: 'Codes customers type at checkout. The server checks every code; the browser never sets a price.',
  },
  {
    id: 'passes',
    group: 'Money',
    label: 'Pirento Pass',
    icon: Ticket,
    roles: ACCESS.catalog,
    intro: 'A Pirento AI plan and a Pirento Vault plan sold together for one price, paid from the wallet.',
  },
  {
    id: 'partners',
    group: 'Money',
    label: 'Partners',
    icon: Handshake,
    roles: ACCESS.partners,
    intro: 'Pirento One plans, partners, the orders their code brought in, and their commission.',
  },
  {
    id: 'certificates',
    group: 'Pirento Intern',
    label: 'Certificates',
    icon: GraduationCap,
    roles: OPS,
    intro: 'Pirento Intern certificates issued.',
  },
  {
    id: 'programme',
    group: 'Pirento Intern',
    label: 'Intern programme',
    icon: GraduationCap,
    roles: ACCESS.mentoring, // mentors see their own interns; prices are superadmin only
    intro:
      'The 3, 6, 9 and 12-month programmes: prices, who is enrolled and their mark, live classes and recordings, and practice tasks the AI could not grade.',
  },
  {
    id: 'intern-work',
    group: 'Pirento Intern',
    label: 'Intern paid work',
    icon: Briefcase,
    roles: ACCESS.openings,
    intro:
      'Paid work from across Pirento for eligible interns. The AI suggests who fits and why; you confirm, review, and approving pays their wallet.',
  },
  {
    id: 'ai',
    group: 'Settings',
    label: 'Pirento AI',
    icon: Sparkles,
    roles: ACCESS.ai, // settings and plans: superadmin
    intro:
      'How much the assistant is used, its switch and free allowance, paid plans, the knowledge it answers from, and answers people rated.',
  },
  {
    id: 'courses',
    group: 'Pirento Intern',
    label: 'Intern courses',
    icon: BookOpen,
    roles: ACCESS.learning,
    intro:
      'Each track: exam time, pass mark and how many questions are drawn; the questions you add to its bank; and its lessons with practice questions.',
  },
  {
    id: 'services',
    group: 'Settings',
    label: 'Services & prices',
    icon: Briefcase,
    roles: STAFF,
    intro:
      'Every service and its price. Finance and superadmins change a price or take a service off sale; superadmins add services, set each one’s packages and page, and the questions asked before and after payment; content editors change a service page’s words and pictures.',
  },
  {
    id: 'notifications',
    group: 'Orders and help',
    label: 'Notifications',
    icon: BellRing,
    roles: ACCESS.whatsapp, // channels, log and broadcasts: ACCESS.notices
    intro:
      'Everything Pirento sends, in one place: each notification’s channels (dashboard, email, SMS, WhatsApp) and how it reads, the delivery log, announcements, and the WhatsApp chats with the bot and Pirento AI.',
  },
  {
    id: 'settings',
    group: 'Settings',
    label: 'Site settings',
    icon: SlidersHorizontal,
    roles: ACCESS.accounts,
    intro: 'The announcement banner, and pausing checkout for a product.',
  },
  {
    id: 'audit',
    group: 'Settings',
    label: 'Audit trail',
    icon: ScrollText,
    roles: ACCESS.audit,
    intro: 'Every staff action: roles, suspensions, money, orders, IDs, tickets, settings.',
  },
  {
    id: 'system',
    group: 'Settings',
    label: 'System',
    icon: Activity,
    roles: ACCESS.system,
    intro: 'Is every service up, how its timed jobs last ran, and switches that stop a money flow at once.',
  },
];

export const isStaffRole = (role) => STAFF.includes(role);
/** Where someone's own area is: staff work in the admin, customers in their dashboard. */
export const homeFor = (user) => (isStaffRole(user?.role) ? '/admin' : '/dashboard');
export const sectionsFor = (role) =>
  ADMIN_SECTIONS.filter((s) => s.roles.includes(role)).sort(
    (a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group),
  );

export const ACCESS_OF = (id) => ADMIN_SECTIONS.find((s) => s.id === id)?.roles ?? [];
