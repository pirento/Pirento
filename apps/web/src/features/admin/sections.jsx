// What each admin section renders. Which roles see which section lives in adminNav.js.
import {StaffQueue} from './StaffQueue';
import {Overview} from './Overview';
import {Users} from './Users';
import {Payments} from './Payments';
import {Certificates} from './Certificates';
import {Partners} from './Partners';
import {Services} from './Services';
import {Audit} from './Audit';
import {System} from './System';
import {Withdrawals} from './Withdrawals';
import {Coupons} from './Coupons';
import {Passes} from './Passes';
import {Team} from './Team';
import {CapitalAdmin} from './CapitalAdmin';
import {LegalDeskAdmin} from '../legal/desk/LegalDeskAdmin';
import {Enquiries} from './Enquiries';
import {Grievances} from './Grievances';
import {Disputes} from './Disputes';
import {Reconcile} from './Reconcile';
import {VaultCases} from './VaultCases';
import {Shipments} from './Shipments';
import {GiftoxAdmin} from './GiftoxAdmin';
import {BlackAdmin} from './BlackAdmin';
import {Invoices} from './Invoices';
import {NoticesAdmin} from './NoticesAdmin';
import {Deletions} from './Deletions';
import {MyWork} from './MyWork';
import {BookService} from './BookService';
import {Settings} from './Settings';
import {Openings} from './Openings';
import {Companies} from './Companies';
import {Courses} from './Courses';
import {AiAdmin} from './AiAdmin';
import {Programme} from './Programme';
import {InternWork} from './InternWork';
import {GreenAdmin} from './GreenAdmin';
import {IdentityAdmin} from '../identity/IdentityQueue';
import {BusinessQueue} from '../business/BusinessQueue';
import {EnrolQueue} from '../identity/EnrolQueue';
import {Centres} from '../identity/Centres';
import {FILTERS, StaffOrder} from '../orders/StaffOrder';
import {TicketQueue} from '../support/TicketQueue';
import {Numbers} from './Numbers';

export const SECTIONS = {
  overview: Overview,
  'my-work': MyWork,
  book: BookService,
  orders: () => (
    <StaffQueue
      path="/orders/staff/queue"
      filters={FILTERS}
      byProduct={{}}
      search="Order number, email or service"
      assign={{path: (id) => `/orders/staff/${id}/assign`, area: 'orders'}}
      render={(o, reload) => <StaffOrder key={o._id} order={o} onChange={reload} />}
    />
  ),
  // Wrapped so the import cycle (those pages import helpers from here) resolves at render time.
  green: GreenAdmin,
  'bharat-id': () => <IdentityAdmin />,
  business: () => <BusinessQueue />,
  enrol: () => <EnrolQueue />,
  centres: () => <Centres />,
  tickets: () => <TicketQueue />,
  enquiries: Enquiries,
  grievances: Grievances,
  vault: VaultCases,
  shipments: Shipments,
  giftox: GiftoxAdmin,
  black: BlackAdmin,
  invoices: Invoices,
  notifications: NoticesAdmin,
  users: Users,
  payments: Payments,
  disputes: Disputes,
  reconcile: Reconcile,
  withdrawals: Withdrawals,
  coupons: Coupons,
  passes: Passes,
  team: Team,
  capital: CapitalAdmin,
  'legal-desk': LegalDeskAdmin,
  deletions: Deletions,
  settings: Settings,
  openings: Openings,
  companies: Companies,
  courses: Courses,
  ai: AiAdmin,
  programme: Programme,
  'intern-work': InternWork,
  certificates: Certificates,
  partners: Partners,
  services: Services,
  audit: Audit,
  system: System,
  numbers: Numbers,
};
