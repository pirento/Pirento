// Black's home: the GST, TDS and income tax due dates in the next 90 days (legalHome.js), as a professional sees them.
import {LEGAL_HOME_CHECKED, upcomingDueDates} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';

const copy = productHome.blackDue;
const TAX = ['gst-filing', 'tds-filing', 'itr-filing'];
const day = (iso, opts = {day: 'numeric', month: 'short'}) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {...opts, timeZone: 'UTC'});

export function BlackDueSoon({n}) {
  const dates = upcomingDueDates(new Date(), 90).filter((d) => TAX.includes(d.slug));
  return (
    <Section id="due">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <ol className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {dates.map((d) => (
          <li
            key={`${d.date}-${d.what}`}
            className="flex items-baseline gap-5 rounded-[22px] border border-rule bg-paper p-6"
            data-reveal
          >
            <time dateTime={d.date} className="num shrink-0 text-3xl!">
              {day(d.date)}
            </time>
            <span className="leading-snug">{d.what}</span>
          </li>
        ))}
      </ol>
      <p className="mt-8 max-w-2xl text-sm text-muted">{copy.qrmp}</p>
      <p className="mt-2 text-sm text-muted">{copy.checked(day(LEGAL_HOME_CHECKED, {dateStyle: 'medium'}))}</p>
    </Section>
  );
}
