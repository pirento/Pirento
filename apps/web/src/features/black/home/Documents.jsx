// Black's home: the documents a professional can make, grouped by category, counted from BLACK_DOCS.
import {BLACK_DOCS} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';

const copy = productHome.black;

export function BlackDocuments({n, inverse}) {
  const groups = Object.entries(Object.groupBy(BLACK_DOCS, (d) => d.category)).sort(
    (a, b) => b[1].length - a[1].length,
  );
  return (
    <Section id="documents" inverse={inverse}>
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <ul className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {groups.map(([category, docs]) => (
          <li key={category} className="flex flex-col rounded-[22px] border border-rule bg-paper p-8" data-reveal>
            <span className="flex items-center justify-between gap-4">
              <h3 className="text-xl">{category}</h3>
              <span className="rounded-full bg-tint-strong px-3 py-1 text-xs tabular-nums">
                {copy.count(docs.length)}
              </span>
            </span>
            <ul className="mt-6 grid gap-2 text-sm text-muted">
              {docs.map((d) => (
                <li key={d.id}>{d.title}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <Button to="/black/dashboard/studio" variant="outline" className="mt-10">
        {copy.open}
      </Button>
    </Section>
  );
}
