// A product's own home page, laid out by its design (designs.js) and numbered in order.
import {Fragment, useRef} from 'react';
import {useParams} from 'react-router-dom';
import {AlertTriangle} from 'lucide-react';
import {getProduct} from '@pirento/shared';
import {ContactCta} from '../../components/layout/ContactCta';
import {PlansSection} from '../partner/PlansSection';
import {AiEverywhere, AiPlans} from '../ai/AiHomeSections';
import {ProgrammesSection} from '../learning/ProgrammesSection';
import {BusinessSection} from '../business/BusinessSection';
import {CapitalBusinessSection} from '../capital/business/HomeSection';
import {AuthSection, WaysSection} from '../identity/HomeSections';
import {useApi} from '../../lib/api/useApi';
import {Faq} from '../../components/ui/Blocks';
import {Section, SectionHeader} from '../../components/ui/Heading';
import {NotFound} from '../ecosystem/NotFoundPage';
import {Hero} from './Hero';
import {Audience, Features, How, Related, titleFor} from './HomeSections';
import {Extra} from './ProductExtra';
import {GreenImpact} from './GreenImpact';
import {Compare} from '../legal/home/Compare';
import {Directory} from '../legal/home/Directory';
import {Documents} from '../legal/home/Documents';
import {DueDates} from '../legal/home/DueDates';
import {Office} from '../legal/home/Office';
import {designFor} from './designs';
import {VaultFree, VaultKeep, VaultQuiet} from '../vault/home/VaultHome';
import {CapitalApproval} from '../capital/home/Approval';
import {OneMaths} from '../partner/home/Maths';
import {BlackDueSoon} from '../black/home/DueSoon';
import {GiftoxCompanies} from '../giftox/home/Companies';
import {InternTracks} from '../learning/home/Tracks';
import {GreenMore} from '../green/home/More';
import {AiTools} from '../ai/home/Tools';
import {IdSafety} from '../identity/home/Safety';
import {CapitalStages} from '../capital/home/Stages';
import {OneLines} from '../partner/home/Lines';
import {BlackDocuments} from '../black/home/Documents';
import {GiftoxWays} from '../giftox/home/Ways';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';
import {useServicesFor} from '../../lib/prices';

function Questions({product, variant = 'side', n}) {
  const header = <SectionHeader n={n} label="Questions" title={titleFor(product, 'faq', 'Before you / begin.')} />;
  const body = (
    <>
      <Faq items={product.faq} />
      <div className="mt-8 flex gap-4 rounded-[18px] border border-rule p-6" data-reveal>
        <AlertTriangle aria-hidden className="mt-1 size-5 shrink-0" />
        <p className="text-[0.95rem] leading-relaxed text-muted">
          <span className="font-medium text-ink">Limits: </span>
          {product.caveat}
        </p>
      </div>
    </>
  );
  // wide: the heading on top, the questions across the page below it.
  if (variant === 'wide') {
    return (
      <Section id="faq">
        {header}
        <div className="mt-16 max-w-4xl">{body}</div>
      </Section>
    );
  }
  return (
    <Section id="faq">
      <div className="grid gap-12 md:grid-cols-12">
        <div className="md:col-span-4">{header}</div>
        <div className="md:col-span-8">{body}</div>
      </div>
    </Section>
  );
}

export function ProductHome() {
  const {slug} = useParams();
  const product = getProduct(slug);
  const services = useServicesFor(slug);
  // Pirento One shows its plans, once a superadmin has made some.
  const plans = useApi(slug === 'one' ? '/orders/partner-plans' : null).data ?? [];
  const ref = useRef(null);
  usePageMotion(ref, [slug]);
  usePageMeta({title: product ? `${product.name} — ${product.overview}` : 'Not found', description: product?.overview});
  if (!product) return <NotFound />;
  const design = designFor(slug);
  const withServices = {...product, services: services.some((s) => s.price)};

  // Every section a home can show; the design's `order` picks and orders them. Numbers follow the order, so a
  // skipped one (no plans yet) leaves no gap.
  const SECTIONS = {
    features: (n) => <Features product={product} variant={design.features} n={n} />,
    extra: (n) => <Extra product={product} n={n} />,
    how: (n) => <How product={product} variant={design.how} n={n} />,
    who: (n) => <Audience product={product} variant={design.who} n={n} />,
    faq: (n) => <Questions product={product} variant={design.faq} n={n} />,
    related: (n) => <Related product={product} variant={design.related} n={n} />,
    plans: plans.length > 0 && ((n) => <PlansSection plans={plans} n={n} />),
    compare: (n) => <Compare n={n} />,
    documents: (n) => <Documents n={n} />,
    dueDates: (n) => <DueDates n={n} />,
    directory: (n) => <Directory n={n} />,
    office: (n) => <Office n={n} />,
    greenImpact: (n) => <GreenImpact n={n} />,
    greenMore: (n) => <GreenMore n={n} />,
    vaultKeep: (n) => <VaultKeep n={n} />,
    vaultFree: (n) => <VaultFree n={n} />,
    vaultQuiet: (n, dark) => <VaultQuiet n={n} inverse={dark} />,
    capitalStages: (n) => <CapitalStages n={n} />,
    capitalApproval: (n, dark) => <CapitalApproval n={n} inverse={dark} />,
    capitalBusiness: (n) => <CapitalBusinessSection n={n} />,
    oneLines: (n) => <OneLines n={n} />,
    oneMaths: (n, dark) => <OneMaths plans={plans} n={n} inverse={dark} />,
    blackDocuments: (n, dark) => <BlackDocuments n={n} inverse={dark} />,
    blackDue: (n) => <BlackDueSoon n={n} />,
    giftoxWays: (n) => <GiftoxWays n={n} />,
    giftoxCompanies: (n) => <GiftoxCompanies n={n} />,
    internTracks: (n) => <InternTracks n={n} />,
    programmes: (n, dark) => <ProgrammesSection n={n} inverse={dark} />,
    aiTools: (n) => <AiTools n={n} />,
    aiEverywhere: (n) => <AiEverywhere n={n} />,
    aiPlans: (n) => <AiPlans n={n} />,
    idWays: (n) => <WaysSection n={n} />,
    idSafety: (n, dark) => <IdSafety n={n} inverse={dark} />,
    idAuth: (n) => <AuthSection n={n} />,
    idBusiness: (n) => <BusinessSection n={n} />,
  };
  const shown = [...design.order, 'contact'].filter((key) => key === 'contact' || SECTIONS[key]);

  return (
    <div ref={ref} key={slug}>
      <Hero product={withServices} design={design} />
      <div className="bands">
        {shown.map((key, i) => (
          <Fragment key={key}>
            {key === 'contact' ? <ContactCta n={i + 1} /> : SECTIONS[key](i + 1, key === design.dark)}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
