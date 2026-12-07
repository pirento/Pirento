// Green's home: the ways to plant beyond one tree (monthly, planting days, teams, gifts, checks, certificates).
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {Button} from '../../../components/ui/Button';
import {productHome} from '../../../data/site';

const copy = productHome.greenMore;

export function GreenMore({n}) {
  return (
    <Section id="more">
      <SectionHeader n={n} label={copy.label} title={copy.title} />
      <ul className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {copy.items.map((it, i) => (
          <li key={it.title} className="rounded-[22px] border border-rule bg-paper p-8" data-reveal>
            <span className="flex size-12 items-center justify-center rounded-full bg-tint-strong text-sm tabular-nums">
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-8 text-xl">{it.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{it.body}</p>
          </li>
        ))}
      </ul>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button to="/green/map">{copy.map}</Button>
        <Button to="/verify" variant="outline">
          {copy.verify}
        </Button>
      </div>
    </Section>
  );
}
