// Legal home: every service by category, with its price and usual time, the way an index page lists them.
import {Link} from 'react-router-dom';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {legalHome} from '../../../data/site';
import {inr} from '../../../lib/format';
import {useLegalAreas, useServicesFor} from '../../../lib/prices';

const copy = legalHome.directory;

export function Directory({n}) {
  const services = useServicesFor('legal');
  const areas = useLegalAreas()
    .map((area) => ({...area, list: services.filter((s) => s.category === area.title)}))
    .filter((a) => a.list.length);
  return (
    <Section id="all-services">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro(services.length, areas.length)} />
      <div className="mt-16 columns-1 gap-12 sm:columns-2 lg:columns-3">
        {areas.map(({title, anchor, list}) => (
          <section key={title} className="mb-12 break-inside-avoid" data-reveal>
            <h3 className="border-b border-ink pb-3 text-lg font-medium">
              <Link to={`/legal/services#${anchor}`} className="hover:underline">
                {title}
              </Link>
            </h3>
            <ul>
              {list.map((s) => (
                <li key={s.slug}>
                  <Link
                    to={`/services/${s.slug}`}
                    className="flex items-baseline justify-between gap-4 border-b border-rule py-2.5 text-[0.95rem] hover:underline"
                  >
                    <span className="min-w-0">{s.name}</span>
                    <span className="shrink-0 text-right text-xs text-muted tabular-nums">
                      {s.price ? inr(s.price) : copy.consult}
                      {s.deliveryTime && <span className="block">{s.deliveryTime}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Section>
  );
}
