// Pirento Capital for Business: a business's own console, apart from a person's Capital. Onboarding (the owner's
// Bharat ID, company details, the team's approval) until approved; then customers, ledger, settlements and company.
import {Navigate, useParams} from 'react-router-dom';
import {MERCHANT_FIELDS, getProduct} from '@pirento/shared';
import {StatsRow} from '../../../components/ui/Blocks';
import {Button} from '../../../components/ui/Button';
import {DashSection} from '../../../components/ui/DashSection';
import {capitalBusiness as copy} from '../../../data/site';
import {useApi} from '../../../lib/api/useApi';
import {usePageMeta} from '../../../lib/page';
import {useSignedIn} from '../../auth/useSignedIn';
import {AppFrame} from '../../products/AppFrame';
import {StatusTag, day, money} from '../parts';
import {Ledger, Settlements} from './Books';
import {Customers} from './Customers';
import {Onboarding} from './Onboarding';
import {Team} from './Team';
import {EnrolQueue} from '../../identity/EnrolQueue';

const product = getProduct('capital');

function Overview({data}) {
  const s = data.stats;
  return (
    <>
      <StatsRow
        compact
        stats={[
          {value: String(s.customers), label: copy.overview.stats.customers},
          {value: String(s.pending), label: copy.overview.stats.pending},
          {value: money(s.unbilled), label: copy.overview.stats.unbilled},
          // A cashier is not shown the money (null from the service).
          ...(s.toReceive == null
            ? []
            : [
                {value: money(s.toReceive), label: copy.overview.stats.toReceive},
                {value: money(s.received), label: copy.overview.stats.received},
                {value: money(s.defaulted), label: copy.overview.stats.defaulted},
              ]),
        ]}
      />
      <DashSection n={1} id="next" label={copy.overview.next.label} title={copy.overview.next.title}>
        <div className="flex flex-wrap gap-3">
          <Button to="/capital/business/dashboard/customers" variant="accent">
            {copy.overview.find}
          </Button>
          <Button to="/capital/business/dashboard/ledger" variant="outline">
            {copy.overview.ledger}
          </Button>
        </div>
      </DashSection>
    </>
  );
}

function Company({data}) {
  const m = data.merchant;
  if (!m) return <Navigate to="/capital/business/dashboard" replace />;
  const rows = [
    [copy.company.owner, `${m.owner?.name ?? ''} · Bharat ID ${m.owner?.bharatId ?? ''}`],
    ...MERCHANT_FIELDS.filter((f) => m[f.id]).map((f) => [f.label.replace(' (optional)', ''), m[f.id]]),
    ...(m.decidedAt && m.status === 'approved' ? [[copy.company.since, day(m.decidedAt)]] : []),
  ];
  return (
    <DashSection n={1} id="company" label={copy.company.label} title={copy.company.title}>
      <dl className="grid max-w-3xl border-t border-rule sm:grid-cols-[14rem_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="border-b border-rule py-3 text-sm text-muted">{k}</dt>
            <dd className="border-b border-rule py-3 break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm text-muted">{copy.onboarding.locked}</p>
    </DashSection>
  );
}

const Enrol = ({data}) => <EnrolQueue base="/capital/shop/enrol" shop digio={data.digio} />;
const SECTIONS = {
  overview: Overview,
  customers: Customers,
  ledger: Ledger,
  settlements: Settlements,
  enrol: Enrol,
  company: Company,
  team: Team,
};
const RANK = {cashier: 1, manager: 2, owner: 3};

export function CapitalBusiness() {
  const {section = 'overview'} = useParams();
  const {redirect, user} = useSignedIn();
  const shop = useApi(user ? '/capital/shop' : null);
  const current = copy.dashboard.sections.find((s) => s.id === section && !s.to);
  usePageMeta({title: `${copy.dashboard.title} · ${current?.label ?? 'Dashboard'}`});
  if (redirect) return redirect;
  if (!current) return <Navigate to="/capital/business/dashboard" replace />;

  const d = shop.data;
  const approved = d?.merchant?.status === 'approved';
  const onboarding = d && !approved;
  const frame = {
    product,
    section,
    eyebrow: `${copy.dashboard.title} · ${current.label}`,
    ready: Boolean(d),
    // Every console page carries the business and where it stands.
    action: d?.merchant && (
      <span className="flex items-center gap-3 text-sm">
        <span className="font-medium">{d.merchant.legalName || d.merchant.shopName}</span>
        <StatusTag status={d.merchant.status} />
      </span>
    ),
  };
  if (shop.error) {
    return (
      <AppFrame {...frame} title={copy.dashboard.title}>
        <p className="body">⚠ {shop.error.message}</p>
      </AppFrame>
    );
  }
  if (!d) return <AppFrame {...frame} title={current.label} />;
  // A manager or cashier of a business not open yet has nothing to do here until it is.
  if (onboarding && d.role && d.role !== 'owner') {
    return (
      <AppFrame {...frame} title={copy.dashboard.title}>
        <p className="body">{copy.teamNotOpen}</p>
      </AppFrame>
    );
  }
  // Until approved, the console is onboarding; the company page shows what was sent once it is approved.
  if (onboarding && section !== 'overview') return <Navigate to="/capital/business/dashboard" replace />;
  if (onboarding) {
    return (
      <AppFrame {...frame} title={copy.onboarding.title} intro={copy.onboarding.intro}>
        <Onboarding data={d} reload={shop.reload} />
      </AppFrame>
    );
  }
  const Section = SECTIONS[section];
  const allowed = !current.need || RANK[d.role] >= RANK[current.need];
  return (
    <AppFrame {...frame} title={current.label} intro={copy.intro[section]}>
      {allowed ? <Section data={d} reload={shop.reload} /> : <p className="body">{copy.notYours(current.need)}</p>}
    </AppFrame>
  );
}
