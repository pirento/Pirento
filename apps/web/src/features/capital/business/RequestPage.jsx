// Pirento Capital for Business, its own pages apart from Capital's home: the introduction (what a business gets on a
// dark band, so it reads as the business side) and, on a page of its own, the request form sent without signing in.
// The hero stays on paper: the site header sits over it and is drawn for a light page.
import {useRef, useState} from 'react';
import {BadgeCheck, Gauge, ReceiptIndianRupee} from 'lucide-react';
import {PageHero} from '../../../components/PageHero';
import {Button} from '../../../components/ui/Button';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {capitalBusiness} from '../../../data/site';
import {usePageMotion} from '../../../lib/motion';
import {usePageMeta} from '../../../lib/page';
import {CompanyForm} from './CompanyForm';

const copy = capitalBusiness.public;
const ICONS = [Gauge, ReceiptIndianRupee, BadgeCheck];
const signIn = '/login?next=%2Fcapital%2Fbusiness%2Fdashboard';

/** /capital/business: what a business gets and how it joins. */
export function CapitalBusinessRequest() {
  const ref = useRef(null);
  usePageMotion(ref);
  usePageMeta({title: capitalBusiness.dashboard.title, description: copy.intro});
  return (
    <div ref={ref}>
      <PageHero label={capitalBusiness.dashboard.title} title={copy.title} hl={copy.hl} intro={copy.intro}>
        <div className="mt-10 flex flex-wrap gap-3" data-hero-fade>
          <Button to="/capital/business/request" variant="accent">
            {copy.ask}
          </Button>
          <Button to={signIn} variant="outline">
            {copy.signIn}
          </Button>
        </div>
      </PageHero>

      {/* A dark band right after the hero, so the business side reads apart from Capital's home. */}
      <Section inverse>
        <SectionHeader n={1} label={copy.gets.label} title={copy.gets.title} />
        <ul className="mt-16 grid gap-4 md:grid-cols-3">
          {copy.gets.items.map((g, i) => {
            const Icon = ICONS[i];
            return (
              <li key={g.title} className="rounded-[18px] border border-rule p-6" data-reveal>
                <span className="flex size-11 items-center justify-center rounded-full border border-rule">
                  <Icon aria-hidden className="size-5" />
                </span>
                <h3 className="mt-8 text-2xl">{g.title}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-muted">{g.body}</p>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section>
        <SectionHeader n={2} label={copy.how.label} title={copy.how.title} />
        <ol className="mt-16 grid gap-px overflow-hidden rounded-[22px] border border-rule bg-rule sm:grid-cols-2 xl:grid-cols-4">
          {copy.how.steps.map((s, i) => (
            <li key={s.title} className="bg-paper p-6 md:p-8" data-reveal>
              <p className="eyebrow">{String(i + 1).padStart(2, '0')}</p>
              <h3 className="mt-6 text-2xl">{s.title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-[22px] border border-rule p-8" data-reveal>
            <h2 className="text-2xl">{copy.doors.login.title}</h2>
            <p className="body mt-3">{copy.doors.login.body}</p>
            <Button to={signIn} variant="accent" className="mt-8">
              {copy.signIn}
            </Button>
          </div>
          <div className="rounded-[22px] border border-rule p-8" data-reveal>
            <h2 className="text-2xl">{copy.doors.request.title}</h2>
            <p className="body mt-3">{copy.doors.request.body}</p>
            <Button to="/capital/business/request" variant="outline" className="mt-8">
              {copy.ask}
            </Button>
          </div>
        </div>
      </Section>
    </div>
  );
}

/** /capital/business/request: the request form alone. */
export function CapitalBusinessForm() {
  const ref = useRef(null);
  const [sent, setSent] = useState(false);
  usePageMotion(ref);
  usePageMeta({title: `${copy.form.page} · ${capitalBusiness.dashboard.title}`, description: copy.form.intro});
  return (
    <div ref={ref}>
      <PageHero label={capitalBusiness.dashboard.title} title={copy.form.title} intro={copy.form.intro} />
      <Section>
        {sent ? (
          <p role="status" className="body max-w-2xl rounded-[22px] border border-rule p-6 md:p-8">
            {copy.sent}
          </p>
        ) : (
          <CompanyForm pub submitLabel={copy.ask} onSent={() => setSent(true)} />
        )}
      </Section>
    </div>
  );
}
