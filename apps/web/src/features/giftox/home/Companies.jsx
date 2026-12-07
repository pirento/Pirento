// Giftox's home: gifting for a company: the logo steps (BRANDING_STEPS) and what a large order gets.
import {BRANDING_STEPS, GIFTOX} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';

const copy = productHome.giftoxCompanies;

export function GiftoxCompanies({n}) {
  return (
    <Section id="companies">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <div className="mt-16 grid gap-12 lg:grid-cols-12">
        <ol className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          {BRANDING_STEPS.map((s, i) => (
            <li key={s.id} className="rounded-[22px] border border-rule bg-paper p-6" data-reveal>
              <span className="flex size-10 items-center justify-center rounded-full bg-tint-strong text-sm tabular-nums">
                {i + 1}
              </span>
              <p className="mt-6 text-lg">{s.label}</p>
            </li>
          ))}
        </ol>
        <ul className="border-t border-rule lg:col-span-5">
          {copy.points(GIFTOX).map((p) => (
            <li key={p} className="border-b border-rule py-5 leading-relaxed" data-reveal>
              {p}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
