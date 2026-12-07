// Pirento One's home: every line a member earns on, each in its product's colour, and the one that earns nothing.
import {Link} from 'react-router-dom';
import {LOCK_DAYS, NO_COMMISSION, ONE_LINES, getProduct} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {ProductIcon} from '../../../components/ui/ProductIcon';
import {productHome} from '../../../data/site';

const copy = productHome.one;

export function OneLines({n}) {
  return (
    <Section id="lines">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <ul className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ONE_LINES.map((l) => {
          const p = getProduct(l.product);
          return (
            <li key={l.key} data-reveal>
              <Link
                to={`/${p.slug}`}
                // The tint utilities read this --accent, so each card wears its own product's colour.
                style={{'--accent': p.color}}
                className="group flex h-full items-center gap-4 rounded-[22px] border border-transparent bg-tint p-6 transition-colors duration-500 hover:border-(--accent)"
              >
                <ProductIcon product={p} className="size-8 shrink-0" />
                <span className="font-medium">{l.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-8 grid gap-2 text-sm text-muted">
        <p>{copy.lock(LOCK_DAYS)}</p>
        {NO_COMMISSION.includes('capital') && <p>{copy.none}</p>}
      </div>
    </Section>
  );
}
