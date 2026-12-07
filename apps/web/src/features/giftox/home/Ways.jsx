// Giftox's home: the ways to send, with every number from GIFTOX.
import {GIFTOX} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';

const copy = productHome.giftox;

export function GiftoxWays({n}) {
  return (
    <Section id="ways">
      <SectionHeader n={n} label={copy.label} title={copy.title} />
      <ol className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {copy.ways.map((w, i) => (
          <li key={w.title} className="flex flex-col rounded-[22px] border border-rule bg-paper p-8" data-reveal>
            <span className="flex size-12 items-center justify-center rounded-full bg-tint-strong text-sm tabular-nums">
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-10 text-2xl">{w.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{w.body(GIFTOX)}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
