// Capital's home: the five risk stages, each with the score it starts at and its default starting limit.
import {CAPITAL_DEFAULTS, RISK_STAGES} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';
import {inr} from '../../../lib/format';

const copy = productHome.capital;

export function CapitalStages({n}) {
  return (
    <Section id="stages">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <ol className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {RISK_STAGES.map((s, i) => {
          const limit = CAPITAL_DEFAULTS.stageLimits[i];
          return (
            <li key={s.stage} className="flex flex-col rounded-[22px] border border-rule bg-paper p-8" data-reveal>
              <span className="flex size-12 items-center justify-center rounded-full bg-tint-strong text-sm tabular-nums">
                {s.stage}
              </span>
              <h3 className="mt-8 text-xl">{s.name}</h3>
              {/* The safer the stage, the fuller the bar. */}
              <span aria-hidden className="mt-6 h-1.5 rounded-full bg-tint-strong">
                <span className="block h-full rounded-full bg-ink" style={{width: `${100 - i * 20}%`}} />
              </span>
              <dl className="mt-6 grid gap-3 text-sm">
                <div>
                  <dt className="text-muted">{copy.score}</dt>
                  <dd className="num mt-1 text-2xl!">{s.min || 300}</dd>
                </div>
                <div>
                  <dt className="text-muted">{copy.limit}</dt>
                  <dd className="mt-1 text-lg font-medium">{limit ? inr(limit / 100) : copy.none}</dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ol>
      <p className="mt-8 max-w-2xl text-sm text-muted">{copy.note}</p>
    </Section>
  );
}
