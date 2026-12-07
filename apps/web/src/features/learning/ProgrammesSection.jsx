// The Pirento Intern home page's programme section: the four lengths as pricing cards, with the prices a superadmin
// set (read live), and what every programme includes.
import {Button} from '../../components/ui/Button';
import {CheckList} from '../../components/ui/Blocks';
import {Section, SectionHeader} from '../../components/ui/Heading';
import {appDashboards} from '../../data/site';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';

const copy = appDashboards.intern.programme;

export function ProgrammesSection({n, inverse}) {
  const programs = useApi('/learning/programs').data ?? [];
  return (
    <Section id="programmes" inverse={inverse}>
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.homeIntro} />
      <ul className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {programs.map((p) => (
          <li
            key={p.months}
            className={`flex flex-col rounded-[22px] border border-rule p-6 md:p-8 ${p.onSale ? 'bg-paper' : ''}`}
            data-reveal
          >
            <h3 className="eyebrow">{copy.monthsLabel(p.months)}</h3>
            {/* A length without a price yet says so in words, never a bare dash, and offers no Join button. */}
            {p.onSale ? (
              <>
                <p className="mt-6 display text-5xl tabular-nums">{p.price ? inr(p.price / 100) : 'Free'}</p>
                <p className="mt-2 text-sm text-muted">{copy.packageLabel}</p>
                <div className="mt-auto pt-8">
                  <Button to="/intern/dashboard/programme" variant="outline" className="w-full justify-center">
                    {copy.see}
                  </Button>
                </div>
              </>
            ) : (
              <p className="mt-6 text-lg text-muted">{copy.soon}</p>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-12 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <CheckList items={copy.includes} />
        </div>
        <p className="text-sm text-muted lg:col-span-5">{copy.note}</p>
      </div>
    </Section>
  );
}
