// Legal home: the first papers our team asks for on the most asked services (from each service page's own list).
import {Link} from 'react-router-dom';
import {Check} from 'lucide-react';
import {servicePage} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {legalHome} from '../../../data/site';
import {useServicesFor} from '../../../lib/prices';

const copy = legalHome.documents;
const SHOWN = 5;

export function Documents({n}) {
  const services = useServicesFor('legal');
  const cards = copy.slugs
    .map((slug) => ({service: services.find((s) => s.slug === slug), docs: servicePage(slug).documents}))
    .filter((c) => c.service && c.docs.length);
  return (
    <Section id="documents">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <ul className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map(({service, docs}) => (
          <li key={service.slug} className="flex flex-col rounded-[22px] border border-rule p-8" data-reveal>
            <h3 className="text-xl">{service.name}</h3>
            <ul className="mt-6 space-y-3">
              {docs.slice(0, SHOWN).map((d) => (
                <li key={d} className="flex gap-3 leading-relaxed text-muted">
                  <Check aria-hidden className="mt-1 size-4 shrink-0 text-ink" />
                  {d}
                </li>
              ))}
            </ul>
            <Link to={`/services/${service.slug}#ready`} className="mt-auto pt-6 text-sm underline underline-offset-4">
              {docs.length > SHOWN ? copy.more(docs.length - SHOWN) : service.name}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
