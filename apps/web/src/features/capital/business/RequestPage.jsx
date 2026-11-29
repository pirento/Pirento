// Pirento Capital for Business, the public page: how a business joins (as with Bharat ID for Business) and the
// request form, sent without signing in.
import {useRef, useState} from 'react';
import {PageHero} from '../../../components/PageHero';
import {Button} from '../../../components/ui/Button';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {capitalBusiness} from '../../../data/site';
import {usePageMotion} from '../../../lib/motion';
import {usePageMeta} from '../../../lib/page';
import {CompanyForm} from './CompanyForm';

const copy = capitalBusiness.public;

export function CapitalBusinessRequest() {
  const ref = useRef(null);
  const [sent, setSent] = useState(false);
  usePageMotion(ref);
  usePageMeta({title: capitalBusiness.dashboard.title, description: copy.intro});
  return (
    <div ref={ref}>
      <PageHero label={capitalBusiness.dashboard.title} title={copy.title} hl={copy.hl} intro={copy.intro}>
        <div className="mt-10 flex flex-wrap gap-3" data-hero-fade>
          <Button href="#request" variant="accent">
            {copy.ask}
          </Button>
          <Button to="/login?next=%2Fcapital%2Fbusiness%2Fdashboard" variant="outline">
            {copy.signIn}
          </Button>
        </div>
      </PageHero>

      <Section>
        <SectionHeader n={1} label={copy.how.label} title={copy.how.title} />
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

      <Section id="request">
        <SectionHeader n={2} label={copy.form.label} title={copy.form.title} />
        <div className="mt-16">
          {sent ? (
            <p role="status" className="body max-w-2xl rounded-[22px] border border-rule p-6 md:p-8">
              {copy.sent}
            </p>
          ) : (
            <CompanyForm pub submitLabel={copy.ask} onSent={() => setSent(true)} />
          )}
        </div>
      </Section>
    </div>
  );
}
