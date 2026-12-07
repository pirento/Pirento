// A product's own home page, laid out by its design (designs.js) and numbered in order.
import {useRef} from 'react';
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
import {VaultKeep, VaultQuiet} from '../vault/home/VaultHome';
import {CapitalStages} from '../capital/home/Stages';
import {OneLines} from '../partner/home/Lines';
import {BlackDocuments} from '../black/home/Documents';
import {GiftoxWays} from '../giftox/home/Ways';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';
import {useServicesFor} from '../../lib/prices';

function Questions({product, n}) {
  return (
    <Section id="faq">
      <div className="grid gap-12 md:grid-cols-12">
        <div className="md:col-span-4">
          <SectionHeader n={n} label="Questions" title={titleFor(product, 'faq', 'Before you / begin.')} />
        </div>
        <div className="md:col-span-8">
          <Faq items={product.faq} />
          <div className="mt-8 flex gap-4 rounded-[18px] border border-rule p-6" data-reveal>
            <AlertTriangle aria-hidden className="mt-1 size-5 shrink-0" />
            <p className="text-[0.95rem] leading-relaxed text-muted">
              <span className="font-medium text-ink">Limits: </span>
              {product.caveat}
            </p>
          </div>
        </div>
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

  // The sections this site shows, in order; numbers follow, so a skipped one leaves no gap.
  const sections = [
    (n) => <Features key="f" product={product} variant={design.features} n={n} />,
    design.covers !== 'extra' && ((n) => <Extra key="e" product={product} n={n} />),
    slug === 'green' && ((n) => <GreenImpact key="gi" n={n} />),
    slug === 'vault' && ((n) => <VaultKeep key="vk" n={n} />),
    slug === 'capital' && ((n) => <CapitalStages key="cs" n={n} />),
    slug === 'one' && ((n) => <OneLines key="ol" n={n} />),
    slug === 'black' && ((n) => <BlackDocuments key="bd" n={n} />),
    slug === 'giftox' && ((n) => <GiftoxWays key="gw" n={n} />),
    slug === 'legal' && ((n) => <Compare key="lc" n={n} />),
    slug === 'legal' && ((n) => <Documents key="ld" n={n} />),
    slug === 'legal' && ((n) => <How key="h" product={product} variant={design.how} n={n} />),
    slug === 'legal' && ((n) => <DueDates key="ldd" n={n} />),
    (n) => <Audience key="a" product={product} n={n} />,
    slug === 'legal' && ((n) => <Directory key="ldir" n={n} />),
    plans.length > 0 && ((n) => <PlansSection key="p" plans={plans} n={n} />),
    slug === 'intern' && ((n) => <ProgrammesSection key="ip" n={n} />),
    slug === 'ai' && ((n) => <AiEverywhere key="ae" n={n} />),
    slug === 'ai' && ((n) => <AiPlans key="ap" n={n} />),
    slug === 'bharat-id' && ((n) => <WaysSection key="w" n={n} />),
    slug === 'bharat-id' && ((n) => <AuthSection key="au" n={n} />),
    slug === 'bharat-id' && ((n) => <BusinessSection key="b" n={n} />),
    slug === 'capital' && ((n) => <CapitalBusinessSection key="cb" n={n} />),
    // Legal shows How beside its own sections above.
    design.covers !== 'how' &&
      slug !== 'legal' &&
      ((n) => <How key="h" product={product} variant={design.how} n={n} />),
    slug === 'vault' && ((n) => <VaultQuiet key="vq" n={n} />),
    (n) => <Questions key="q" product={product} n={n} />,
    slug === 'legal' && ((n) => <Office key="lo" n={n} />),
    (n) => <Related key="r" product={product} n={n} />,
    (n) => <ContactCta key="c" n={n} />,
  ].filter(Boolean);

  return (
    <div ref={ref} key={slug}>
      <Hero product={withServices} design={design} />
      <div className="bands">{sections.map((render, i) => render(i + 1))}</div>
    </div>
  );
}
