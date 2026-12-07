// Legal home: statutory due dates in the next 60 days (legalHome.js), each with the service that files it.
import {Link} from 'react-router-dom';
import {upcomingDueDates} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {legalHome} from '../../../data/site';

const copy = legalHome.calendar;
const day = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', timeZone: 'UTC'});

export function DueDates({n}) {
  const dates = upcomingDueDates();
  return (
    <Section id="due-dates" className="bg-stone">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <ol className="mt-16 border-t border-rule">
        {dates.map((d) => (
          <li
            key={`${d.date}-${d.what}`}
            className="grid gap-2 border-b border-rule py-5 sm:grid-cols-[8rem_1fr_auto] sm:items-baseline sm:gap-6"
            data-reveal
          >
            <time dateTime={d.date} className="num text-2xl!">
              {day(d.date)}
            </time>
            <span>
              <span className="block text-lg">{d.what}</span>
              <span className="text-sm text-muted">{d.month ? copy.yearly : copy.monthly}</span>
            </span>
            <Link to={`/services/${d.slug}`} className="justify-self-start py-2 text-sm underline underline-offset-4">
              {copy.file}
            </Link>
          </li>
        ))}
      </ol>
    </Section>
  );
}
