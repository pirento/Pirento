// Bharat ID's home: how a holder keeps their ID safe (freeze, new PIN, new mobile, sharing that ends, signed QR).
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {appDashboards, productHome} from '../../../data/site';

const safety = appDashboards['bharat-id'].safety;

export function IdSafety({n, inverse}) {
  const cards = [safety.freeze, safety.pin, safety.mobile, ...productHome.idSafety.more];
  return (
    <Section id="safety" inverse={inverse}>
      <SectionHeader n={n} label={productHome.idSafety.label} title={safety.title} intro={safety.intro} />
      <ul className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c, i) => (
          <li key={c.title} className="rounded-[22px] border border-rule bg-paper p-8" data-reveal>
            <span className="flex size-12 items-center justify-center rounded-full bg-tint-strong text-sm tabular-nums">
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-8 text-xl">{c.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{c.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
