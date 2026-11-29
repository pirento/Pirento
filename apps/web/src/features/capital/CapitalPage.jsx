// Pirento Capital dashboard (a person's own): the credit profile, approvals, bills, P2P udhar, shops, insurance and
// bank auto-pay. Businesses have their own console (business/CapitalBusiness.jsx). One call loads it all.
import {Link} from 'react-router-dom';
import {DashSection} from '../../components/ui/DashSection';
import {appDashboards} from '../../data/site';
import {useApi} from '../../lib/api/useApi';
import {usePageMeta} from '../../lib/page';
import {useSignedIn} from '../auth/useSignedIn';
import {AppFrame} from '../products/AppFrame';
import {Agreement} from './Agreement';
import {Approvals} from './Approvals';
import {AutoPay} from './AutoPay';
import {Bills} from './Bills';
import {Insurance} from './Insurance';
import {Overview} from './Overview';
import {P2P} from './P2P';
import {day} from './parts';

const copy = appDashboards.capital;

function MyShops({d}) {
  return (
    <DashSection n={1} id="shops" label={copy.shops.label} title={copy.shops.title}>
      {d.shops.length === 0 && <p className="body text-muted">{copy.shops.empty}</p>}
      <ul className="border-t border-rule">
        {d.shops.map((s) => (
          <li key={s.linkId} className="flex flex-wrap justify-between gap-3 border-b border-rule py-4">
            <span className="font-medium">
              {s.shopName}
              {s.city && <span className="text-muted"> · {s.city}</span>}
            </span>
            <span className="text-sm text-muted">{copy.shops.since(day(s.since))}</span>
          </li>
        ))}
      </ul>
    </DashSection>
  );
}

const SECTIONS = {
  overview: Overview,
  approvals: Approvals,
  bills: Bills,
  p2p: P2P,
  shops: MyShops,
  agreement: Agreement,
  insurance: Insurance,
  autopay: AutoPay,
};

export function Capital({product, section}) {
  const {redirect, user} = useSignedIn();
  const me = useApi(user ? '/capital/me' : null);
  usePageMeta({
    title: 'Pirento Capital — your credit',
    description: 'Your Pirento credit score and risk stage, udhar at shops, bills and P2P udhar on your Bharat ID.',
  });
  if (redirect) return redirect;
  const Section = SECTIONS[section] ?? Overview;
  const words = copy.sections[section] ?? copy.sections.overview;
  const d = me.data;
  return (
    <AppFrame product={product} section={section} ready={!me.loading} title={words.title} intro={words.intro}>
      {me.error && <p className="body">⚠ {me.error.message}</p>}
      {d && !d.lendingOn && (
        <p className="body rounded-[22px] border border-rule p-6">
          {copy.off}{' '}
          <Link to="/support?product=capital" className="underline">
            {copy.offAsk}
          </Link>
        </p>
      )}
      {d && <Section d={d} reload={me.reload} product={product} />}
    </AppFrame>
  );
}
