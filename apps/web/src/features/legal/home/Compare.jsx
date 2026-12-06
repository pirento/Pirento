// Legal home: the business types side by side (rules from legalHome.js, price and time from the live catalogue).
import {Link} from 'react-router-dom';
import {LEGAL_ENTITY_TYPES} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {legalHome} from '../../../data/site';
import {inr} from '../../../lib/format';
import {useServicesFor} from '../../../lib/prices';

const copy = legalHome.compare;

export function Compare({n}) {
  const services = useServicesFor('legal');
  const types = LEGAL_ENTITY_TYPES.map((t) => ({...t, service: services.find((s) => s.slug === t.slug)}));
  const rows = [
    ...copy.rows,
    ['price', copy.price, (t) => (t.service?.price ? inr(t.service.price) : '—')],
    ['time', copy.time, (t) => t.service?.deliveryTime ?? '—'],
  ];
  return (
    <Section id="compare">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      {/* A table on a desktop; it scrolls sideways on a phone rather than squeezing five columns. */}
      <div className="mt-16 overflow-x-auto rounded-[22px] border border-rule" data-reveal>
        <table className="w-full min-w-[56rem] border-collapse text-left">
          <thead>
            <tr className="bg-stone">
              <th scope="col" className="w-48 p-5 text-sm font-normal text-muted">
                <span className="sr-only">Rule</span>
              </th>
              {types.map((t) => (
                <th key={t.slug} scope="col" className="p-5 align-bottom text-lg font-medium">
                  {t.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, label, cell]) => (
              <tr key={key} className="border-t border-rule">
                <th scope="row" className="p-5 align-top text-sm font-normal text-muted">
                  {label}
                </th>
                {types.map((t) => (
                  <td key={t.slug} className="p-5 align-top leading-relaxed">
                    {cell ? cell(t) : t[key]}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-rule">
              <td />
              {types.map((t) => (
                <td key={t.slug} className="p-5">
                  <Link to={`/services/${t.slug}`} className="text-sm underline underline-offset-4">
                    {copy.open}
                  </Link>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </Section>
  );
}
