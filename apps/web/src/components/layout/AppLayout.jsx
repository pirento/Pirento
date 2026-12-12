// The working shell for dashboards and admin: a sidebar instead of the
// marketing navbar and footer, so the page is about the work, not the pitch.
import {createContext, useContext, useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation} from 'react-router-dom';
import {
  ArrowLeftRight,
  BadgeCheck,
  Award,
  BookOpen,
  Briefcase,
  BriefcaseBusiness,
  ReceiptText,
  Archive,
  Building2,
  ClipboardList,
  FileText,
  FolderLock,
  Gem,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Link2,
  Home,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LineChart,
  PieChart,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  MessagesSquare,
  Receipt,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  UserRound,
  Video,
  WalletCards as Wallet2,
  Wallet as WalletIcon,
  X,
  ScrollText,
  TrendingUp,
  Bell,
  CircleCheck,
  Gauge,
  HandCoins,
  Landmark,
  ReceiptIndianRupee,
  ShieldPlus,
  Store,
  Users,
  FileSignature,
  FilePen,
  Webhook,
  Trophy,
  IdCard,
  School,
  CalendarDays,
  UsersRound,
  Repeat,
  Lock,
  Scale,
  UserCog,
  PackagePlus,
  Send,
  FileSpreadsheet,
  ChartColumn,
  FileCheck2,
  IndianRupee,
} from 'lucide-react';
import {PirentoLogo, SiteLogo, hasLogo} from './PirentoLogo';
import {CommandPalette, openCommandPalette} from './CommandPalette';
import {AskAi} from '../../features/ai/AskAi';
import {useSession} from '../../lib/api/session';
import {siteName, useProductSite} from '../../lib/site';
import {isStaffRole, roleLabel, sectionsFor} from '../../features/admin/adminNav';
import {useCounts} from '../../features/admin/useCounts';
import {useIdleSignOut} from '../../lib/idle';
import {ThemeToggle} from './ThemeToggle';
import {NoticeBell} from './NoticeBell';
import {ViewBar} from './ViewBar';
import {SINGLE_PAGE_SECTIONS, bharatIdBusiness, capitalBusiness, productDashboards} from '../../data/site';

const SECTION_ICONS = {
  overview: LayoutDashboard,
  orders: ShoppingBag,
  receipts: Receipt,
  services: Briefcase,
  help: LifeBuoy,
  documents: FileText,
  consultations: MessagesSquare,
  make: FilePen,
  invoices: FileSpreadsheet,
  bank: Landmark,
  clients: Users,
  reports: ChartColumn,
  gst: FileCheck2,
  itr: IndianRupee,
  filings: BadgeCheck,
  practice: BriefcaseBusiness,
  billing: ReceiptText,
  cases: Scale,
  trees: Sprout,
  market: LineChart,
  portfolio: PieChart,
  wallet: WalletIcon,
  exams: GraduationCap,
  certificates: Award,
  openings: Megaphone,
  learn: BookOpen,
  programme: Gem,
  memory: BookOpen,
  tasks: ListChecks,
  classes: Video,
  work: Wallet2,
  internships: Briefcase,
  company: Building2,
  files: FolderLock,
  passwords: KeyRound,
  records: Archive,
  linked: Link2,
  legacy: HeartHandshake,
  networth: TrendingUp,
  will: ScrollText,
  calendar: CalendarDays,
  family: UsersRound,
  security: Lock,
  chat: MessageSquare,
  sell: ShoppingBag,
  referrals: Share2,
  earnings: HandCoins,
  training: GraduationCap,
  plans: Gem,
  sharing: Handshake,
  consents: ListChecks,
  docs: BookOpen,
  checks: ShieldCheck,
  webhooks: Webhook,
  progress: Trophy,
  profile: IdCard,
  college: School,
  apply: ClipboardList,
  credit: Gauge,
  bulk: Send,
  build: PackagePlus,
  approvals: CircleCheck,
  bills: ReceiptIndianRupee,
  p2p: HandCoins,
  shops: Store,
  insurance: ShieldPlus,
  autopay: Landmark,
  shop: Store,
  customers: Users,
  agreement: FileSignature,
  team: UserCog,
  repeat: Repeat,
  ledger: BookOpen,
  settlements: ReceiptIndianRupee,
  support: LifeBuoy,
};

const InApp = createContext(false);
// The business consoles (Bharat ID for Business, Pirento Capital for Business) are their own: a dark sidebar, so
// they never look like a person's dashboard.
const BUSINESS_CONSOLES = [
  {
    base: '/bharat-id/business/dashboard',
    copy: bharatIdBusiness,
    home: ['Bharat ID for Business', '/bharat-id/business'],
  },
  {base: '/capital/business/dashboard', copy: capitalBusiness, home: ['Pirento Capital', '/capital']},
];
const consoleOf = (pathname) => BUSINESS_CONSOLES.find((c) => pathname.startsWith(c.base));
const isBusiness = (pathname) => Boolean(consoleOf(pathname));
/** True inside the app shell; PageHero uses it to render a compact header. */
export const useInApp = () => useContext(InApp);

/** The sidebar groups for where you are: admin, a product's dashboard, or the ecosystem dashboard. */
function useAppNav() {
  const {pathname} = useLocation();
  const {user} = useSession();
  const counts = useCounts(isStaffRole(user?.role) ? user.role : null);
  const product = useProductSite();

  // Staff always get the admin sidebar, also on pages both sides use (a ticket, an order).
  if (pathname.startsWith('/admin') || isStaffRole(user?.role)) {
    return {
      title: 'Pirento Admin',
      // Shown under the logo, so every staffer sees which admin they are signed in as.
      role: isStaffRole(user?.role) ? roleLabel(user.role) : null,
      // One sidebar group per section group (Home, Orders and help … Settings), in adminNav's order.
      groups: Object.entries(Object.groupBy(sectionsFor(user?.role), (s) => s.group)).map(([label, items]) => ({
        label,
        items: items.map((s) => ({...s, to: `/admin/${s.id}`, count: counts[s.id]})),
      })),
    };
  }
  // A business console has its own dashboard, apart from a person's: Bharat ID's or Capital's.
  const biz = consoleOf(pathname);
  if (biz) {
    return {
      title: biz.copy.dashboard.title,
      groups: [
        ...Object.entries(Object.groupBy(biz.copy.dashboard.sections, (s) => s.group)).map(([label, items]) => ({
          label,
          items: items.map((s) => ({
            label: s.label,
            // A section may lead out of the console (the one wallet, the support desk).
            to: s.to ?? (s.id === 'overview' ? biz.base : `${biz.base}/${s.id}`),
            icon: SECTION_ICONS[s.icon],
          })),
        })),
        {label: 'Help', items: [{label: biz.home[0], to: biz.home[1], icon: Home}]},
      ],
    };
  }
  // A product's dashboard is its own app: only its sections, never the other products. Wallet and Support
  // appear in every product, but there is one wallet and one support desk behind them.
  if (product) {
    const sections = productDashboards[product.slug] ?? SINGLE_PAGE_SECTIONS;
    const item = (s, i) => ({
      label: s.label,
      to: s.support
        ? `/support?product=${product.slug}`
        : i === 0
          ? `/${product.slug}/dashboard`
          : `/${product.slug}/dashboard/${s.id}`,
      icon: SECTION_ICONS[s.icon],
    });
    const website = {label: `${product.short} website`, to: `/${product.slug}`, icon: Home};
    // Every dashboard names a group on each section (data/site.js), shown as headings like Pirento Black's.
    const groups = Object.entries(
      Object.groupBy(
        sections.map((s, i) => ({...item(s, i), g: s.group})),
        (s) => s.g,
      ),
    );
    return {
      title: product.name,
      groups: groups.map(([label, items], i) => ({
        label,
        items: i === groups.length - 1 ? [...items, website] : items,
      })),
    };
  }
  // The Pirento dashboard is the account's own place: money, records, support and settings for every product.
  // It does not list the products; each one is reached from its own site and keeps its own dashboard.
  return {
    title: 'Pirento Ecosystem',
    groups: [
      {label: 'Home', items: [{label: 'Overview', to: '/dashboard', icon: LayoutDashboard}]},
      {
        label: 'Money',
        items: [
          {label: 'Wallet', to: '/wallet', icon: WalletIcon},
          {label: 'Payments', to: '/payments', icon: ArrowLeftRight},
          {label: 'Receipts', to: '/receipts', icon: Receipt},
          {label: 'Subscriptions', to: '/subscriptions', icon: RefreshCw},
        ],
      },
      {
        label: 'Orders and help',
        items: [
          {label: 'Orders', to: '/orders', icon: ShoppingBag},
          {label: 'Support', to: '/support', icon: LifeBuoy},
        ],
      },
      {
        label: 'Settings',
        items: [
          {label: 'Notifications', to: '/notifications', icon: Bell},
          {label: 'Account', to: '/account', icon: UserRound},
        ],
      },
    ],
  };
}

function Sidebar({onNavigate}) {
  const {user, signOut} = useSession();
  const staff = isStaffRole(user?.role);
  const inAdmin = useLocation().pathname.startsWith('/admin');
  const {title, groups, role} = useAppNav();
  const product = useProductSite();
  const {pathname} = useLocation();
  const navRef = useRef(null);
  const business = isBusiness(pathname);
  const hover = business ? 'hover:bg-ink/10' : 'hover:bg-stone';
  // A long admin list scrolls; keep the current page's link in view.
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({block: 'nearest'});
  }, [pathname]);

  return (
    <div className="flex h-full flex-col">
      <Link
        to={product ? `/${product.slug}` : '/'}
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-3 font-display text-[0.95rem] font-semibold tracking-[0.04em] uppercase"
      >
        {business ? (
          <>
            <SiteLogo brand={product.slug} tone="light" alt={product.name} className="h-9 w-auto" />
            <span className="rounded-full border border-rule px-2 py-0.5 text-[0.65rem] tracking-[0.12em]">
              Business
            </span>
          </>
        ) : product && hasLogo(product.slug) ? (
          <SiteLogo brand={product.slug} alt={product.name} className="h-9 w-auto" />
        ) : product ? (
          <>
            <span aria-hidden className="size-2.5 rounded-[3px] bg-accent ring-1 ring-ink" />
            {title}
          </>
        ) : (
          // Pirento's own shells: the logo; the ecosystem names itself, admin shows the role badge below instead.
          <>
            <PirentoLogo alt="Pirento" className="h-6 w-auto" />
            {!role && (
              <span className="text-xs font-medium normal-case tracking-normal text-muted">
                {title.replace('Pirento ', '')}
              </span>
            )}
          </>
        )}
      </Link>
      {role && (
        <p className="mt-4 px-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ink px-3 py-1 text-xs font-medium">
            <ShieldCheck aria-hidden className="size-3.5" /> {role}
          </span>
        </p>
      )}

      <button
        onClick={() => {
          onNavigate?.();
          openCommandPalette();
        }}
        className="mt-6 flex w-full items-center gap-3 rounded-full border border-rule bg-paper px-3 py-2 text-sm text-muted hover:border-ink hover:text-ink"
      >
        <Search aria-hidden className="size-4" /> Search
        <kbd className="ml-auto rounded-md border border-rule px-1.5 text-[0.7rem]">Ctrl K</kbd>
      </button>

      <nav ref={navRef} aria-label="Dashboard" className="mt-6 min-h-0 flex-1 space-y-6 overflow-y-auto">
        {groups.map((g) => (
          <div key={g.label}>
            <p className="eyebrow px-3">{g.label}</p>
            <ul className="mt-2 space-y-0.5">
              {g.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={!item.to.startsWith('/admin/')}
                    onClick={onNavigate}
                    className={({isActive}) =>
                      `flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors ${
                        isActive ? 'bg-ink text-paper' : `text-muted ${hover} hover:text-ink`
                      }`
                    }
                  >
                    {item.icon && <item.icon aria-hidden className="size-4 shrink-0" />}
                    <span className="truncate">{item.label}</span>
                    {item.count > 0 && (
                      <span className="ml-auto rounded-full bg-stone px-2 text-xs text-ink tabular-nums">
                        <span className="sr-only">, waiting: </span>
                        {item.count > 99 ? '99+' : item.count}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-6 space-y-1 border-t border-rule pt-4 text-sm">
        {[
          // Staff only: the way back to the admin from a shared page, and to the public site.
          {label: 'Admin', to: '/admin', icon: ShieldCheck, show: staff && !inAdmin},
          {label: 'Pirento website', to: '/', icon: Home, show: staff},
        ]
          .filter((l) => l.show)
          .map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-full px-3 py-2 text-muted hover:bg-stone hover:text-ink"
            >
              <l.icon aria-hidden className="size-4" /> {l.label}
            </Link>
          ))}
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          {/* A long email wraps before its @ (a zero-width space), never mid-word. */}
          <span className="min-w-0 text-xs break-words text-muted">{user?.email?.replace('@', '\u200b@')}</span>
          <span className="flex items-center gap-2">
            {user && <NoticeBell />}
            <ThemeToggle />
          </span>
        </div>
        <button
          onClick={signOut}
          className={`flex w-full items-center gap-3 rounded-full px-3 py-2 text-muted ${hover} hover:text-ink`}
        >
          <LogOut aria-hidden className="size-4" /> Sign out
        </button>
      </div>
    </div>
  );
}

export function AppLayout({children}) {
  const [open, setOpen] = useState(false);
  const {pathname} = useLocation();
  const product = useProductSite();
  const business = isBusiness(pathname);
  const {user, signOut} = useSession();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useIdleSignOut(isStaffRole(user?.role), signOut);

  return (
    <InApp.Provider value={true}>
      <ViewBar />
      <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* Desktop: a fixed sidebar. Phones: a top bar that opens it as a drawer. */}
        <aside
          // Above the page, so the bell's list opens over the content beside it.
          className={`sticky top-0 z-30 hidden h-dvh border-r border-rule px-4 py-6 lg:block ${business ? 'inverse' : 'bg-stone'}`}
        >
          <Sidebar />
        </aside>
        <header
          className={`sticky top-0 z-40 flex h-16 items-center justify-between border-b border-rule px-5 backdrop-blur lg:hidden ${business ? 'inverse' : 'bg-paper/90'}`}
        >
          {business ? (
            <span className="flex items-center gap-2">
              <SiteLogo brand={product.slug} tone="light" alt={product.name} className="h-8 w-auto" />
              <span className="rounded-full border border-rule px-2 py-0.5 text-[0.65rem] tracking-[0.12em] uppercase">
                Business
              </span>
            </span>
          ) : product && hasLogo(product.slug) ? (
            <SiteLogo brand={product.slug} alt={product.name} className="h-8 w-auto" />
          ) : product ? (
            <span className="font-display text-sm font-semibold tracking-[0.04em] uppercase">{siteName(product)}</span>
          ) : (
            <PirentoLogo alt="Pirento" className="h-6 w-auto" />
          )}
          <span className="flex items-center gap-2">
            {user && <NoticeBell align="right" />}
            <button
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
              className="flex size-10 items-center justify-center rounded-full border border-rule"
            >
              <Menu aria-hidden className="size-4" />
            </button>
          </span>
        </header>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <button aria-label="Close menu" className="absolute inset-0 bg-inverse/60" onClick={() => setOpen(false)} />
            <div
              className={`absolute inset-y-0 left-0 w-[85%] max-w-xs px-4 py-6 ${business ? 'inverse' : 'bg-stone'}`}
            >
              <button
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="absolute top-5 right-4 flex size-9 items-center justify-center rounded-full border border-rule"
              >
                <X aria-hidden className="size-4" />
              </button>
              <Sidebar onNavigate={() => setOpen(false)} />
            </div>
          </div>
        )}
        <main id="main" className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
          {children}
        </main>
        <CommandPalette />
        <AskAi />
      </div>
    </InApp.Provider>
  );
}
