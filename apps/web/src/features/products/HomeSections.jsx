// The sections of a product home page: features (three layouts), who it is for, how it works (two layouts), related products.
import {Link} from 'react-router-dom';
import {ArrowUpRight} from 'lucide-react';
import {getProduct} from '@pirento/shared';
import {Illustration} from '../../components/Illustration';
import {legalHome, productArt, productHome, productIllustration} from '../../data/site';
import {ArtFigure} from '../../components/ArtFigure';
import {Heading, Label, Section, SectionHeader} from '../../components/ui/Heading';
import {Steps} from '../../components/ui/Blocks';
import {ProductIcon} from '../../components/ui/ProductIcon';

/** A section's heading in the product's own words (Legal's in legalHome, the others in productHome), else the shared one. */
export const titleFor = (product, key, fallback) =>
  (product.slug === 'legal' ? legalHome.titles : productHome.titles[product.slug])?.[key] || fallback;

/** A section's own intro where the site words one (Legal), else the product's overview. */
const introFor = (product, key) => (product.slug === 'legal' && legalHome.intros?.[key]) || product.overview;

const featuresOf = (product) => [...product.highlights, ...(product.more ?? [])];

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** A heading's count in words, so it always matches the list under it. */
const countWord = (n) => COUNT_WORDS[n] ?? String(n);

/** Classes that let the last card fill its row: two across on a tablet, three on a desktop. */
const lastSpan = (i, n) =>
  i !== n - 1
    ? ''
    : `${n % 2 ? 'sm:col-span-2' : ''} ${['', 'lg:col-span-3', 'lg:col-span-2'][n % 3] || (n % 2 ? 'lg:col-span-1' : '')}`;

export function Features({product, variant = 'bento', n}) {
  if (variant === 'rows') return <FeatureRows product={product} n={n} />;
  if (variant === 'cards') return <FeatureCards product={product} n={n} />;
  return <FeatureBento product={product} n={n} />;
}

/** Rows: the heading stays put on the left while numbered lines scroll by on the right. */
function FeatureRows({product, n}) {
  return (
    <Section id="features" className="pt-0! md:pt-0!">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <SectionHeader
              n={n}
              label="What you get"
              title={titleFor(product, 'features', `${countWord(featuresOf(product).length)} things / it does.`)}
            />
            <Illustration name={productIllustration[product.slug]} className="mt-12 hidden lg:block" />
          </div>
        </div>
        <ol className="border-t border-rule lg:col-span-8">
          {featuresOf(product).map((h, i) => (
            <li key={h.title} className="grid gap-4 border-b border-rule py-8 sm:grid-cols-[5rem_1fr]" data-reveal>
              <span className="flex size-14 items-center justify-center rounded-2xl bg-tint-strong text-lg tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span>
                <h3 className="text-[clamp(1.5rem,2.4vw,2rem)]">{h.title}</h3>
                <p className="mt-2 max-w-xl text-lg leading-relaxed text-muted">{h.body}</p>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

/** Cards: six even cards on stone, two rows of three. */
function FeatureCards({product, n}) {
  return (
    <Section id="features" className="pt-0! md:pt-0!">
      <SectionHeader
        n={n}
        label="What you get"
        title={titleFor(product, 'features', 'Everything / in one place.')}
        intro={introFor(product, 'features')}
      />
      <Illustration name={productIllustration[product.slug]} className="mt-12 max-w-3xl" />
      <div className="mt-16 grid gap-px overflow-hidden rounded-[22px] border border-tint-strong bg-tint-strong sm:grid-cols-2 lg:grid-cols-3">
        {featuresOf(product).map((h, i, all) => (
          <div
            key={h.title}
            // The last cards stretch over the row's empty cells, so the grid never shows a hole.
            className={`group bg-tint p-8 transition-colors duration-500 hover:bg-paper md:p-10 ${lastSpan(i, all.length)}`}
            data-reveal
          >
            <span className="flex size-12 items-center justify-center rounded-full border border-transparent bg-tint-strong text-sm tabular-nums transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent">
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-12 text-2xl">{h.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{h.body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

/** The last bento card fills its row: on a tablet two across, on a desktop the two beside the lead card come first. */
const bentoLast = (n) =>
  `${n % 2 ? 'md:col-span-2' : ''} ${['lg:col-span-1', 'lg:col-span-3', 'lg:col-span-2'][Math.max(0, n - 2) % 3]}`;

/** Bento: the first feature is a wide card, the rest a grid, so the section reads as a story, not a list. */
function FeatureBento({product, n}) {
  const [lead, ...rest] = featuresOf(product);
  return (
    <Section id="features" className="pt-0! md:pt-0!">
      <SectionHeader
        n={n}
        label="What you get"
        title={titleFor(product, 'features', 'What it does / today.')}
        intro={introFor(product, 'features')}
      />
      <div className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div
          className="flex flex-col justify-between rounded-[22px] bg-tint p-8 md:col-span-2 md:p-12 lg:row-span-2"
          data-reveal
        >
          <span className="eyebrow">01 · {product.short}</span>
          {/* Only where the card is tall (two rows beside it); on a tablet it would fill the screen. */}
          <Illustration name={productIllustration[product.slug]} className="mt-8 hidden lg:block" />
          <div className="mt-10">
            <h3 className="text-[clamp(1.75rem,3vw,2.75rem)] leading-tight">{lead.title}</h3>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">{lead.body}</p>
          </div>
        </div>
        {rest.map((h, i) => (
          <div
            key={h.title}
            // The last card stretches over its row's empty cells (bentoLast), so the grid never shows a hole.
            className={`group flex flex-col rounded-[22px] border border-rule bg-paper p-8 ${i === rest.length - 1 ? bentoLast(rest.length) : ''} transition-[border-color,transform] duration-500 ease-ui hover:-translate-y-1 hover:border-ink`}
            data-reveal
          >
            <span className="flex size-12 items-center justify-center rounded-full border border-transparent bg-tint-strong text-sm tabular-nums transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent">
              {String(i + 2).padStart(2, '0')}
            </span>
            <h3 className="mt-10 text-2xl">{h.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{h.body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

/**
 * Who it is for, in one of three layouts so the homes do not repeat each other: cards across, numbered rows beside a
 * sticky heading, or the heading and picture on the left with the cards stacked on the right.
 */
export function Audience({product, variant = 'cards', n}) {
  if (!product.audience) return null;
  const header = (
    <SectionHeader n={n} label="Who it is for" title={titleFor(product, 'who', 'Made for / people like you.')} />
  );
  const badge = (i) => (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-tint-strong text-sm tabular-nums">
      {String(i + 1).padStart(2, '0')}
    </span>
  );
  if (variant === 'rows' || variant === 'split') {
    return (
      <Section id="who">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              {header}
              <ProductArt product={product} part="who" className="mt-12" />
            </div>
          </div>
          <ol className={`lg:col-span-7 ${variant === 'rows' ? 'border-t border-rule' : 'grid gap-4'}`}>
            {product.audience.map((a, i) => (
              <li
                key={a.title}
                className={
                  variant === 'rows'
                    ? 'flex gap-6 border-b border-rule py-8'
                    : 'flex gap-6 rounded-[22px] border border-rule bg-paper p-8'
                }
                data-reveal
              >
                {badge(i)}
                <span>
                  <h3 className="text-[clamp(1.5rem,2.4vw,2rem)]">{a.title}</h3>
                  <p className="mt-2 text-lg leading-relaxed text-muted">{a.body}</p>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </Section>
    );
  }
  return (
    <Section id="who">
      {header}
      <ProductArt product={product} part="who" className="mt-12 max-w-3xl" />
      <ul className="mt-16 grid gap-4 lg:grid-cols-3">
        {product.audience.map((a, i) => (
          <li
            key={a.title}
            className="flex flex-col rounded-[22px] border border-rule bg-paper p-8 md:p-10"
            data-reveal
          >
            {badge(i)}
            <h3 className="mt-10 text-[clamp(1.5rem,2.4vw,2rem)]">{a.title}</h3>
            <p className="mt-3 text-lg leading-relaxed text-muted">{a.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Cross-links to the products that go well with this one, each in its own colour: cards, or a row of chips. */
export function Related({product, variant = 'cards', n}) {
  const list = (product.related ?? []).map(getProduct).filter(Boolean);
  if (!list.length) return null;
  const header = (
    <SectionHeader n={n} label="Goes well with" title={titleFor(product, 'related', 'One account, / more to use.')} />
  );
  if (variant === 'chips') {
    return (
      <Section>
        {header}
        <ul className="mt-12 flex flex-wrap gap-3">
          {list.map((p) => (
            <li key={p.slug} data-reveal>
              <Link
                to={`/${p.slug}`}
                // The tint utilities read this --accent, so each chip wears its own product's colour.
                style={{'--accent': p.color}}
                className="group flex items-center gap-3 rounded-full border border-transparent bg-tint py-3 pr-5 pl-3 font-medium transition-colors duration-500 hover:border-(--accent)"
              >
                <ProductIcon product={p} className="size-7" />
                {p.name}
                {p.status === 'expected' && <span className="text-sm font-normal text-muted">Expected</span>}
                <ArrowUpRight aria-hidden className="size-4 transition-transform duration-500 group-hover:rotate-45" />
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    );
  }
  return (
    <Section>
      {header}
      <ul className="mt-16 grid gap-4 lg:grid-cols-3">
        {list.map((p) => (
          <li key={p.slug} data-reveal>
            <Link
              to={`/${p.slug}`}
              data-cursor="Open"
              // Each card wears its own product's colour: the tint utilities read this --accent.
              style={{'--accent': p.color}}
              className="group flex h-full flex-col rounded-[22px] border border-transparent bg-tint p-8 transition-[border-color,transform] duration-500 ease-ui hover:-translate-y-1 hover:border-(--accent)"
            >
              <span aria-hidden className="mb-8 h-1.5 w-12 rounded-full bg-(--accent)" />
              <span className="flex items-center justify-between">
                <span className="flex items-center gap-3 font-medium">
                  <ProductIcon product={p} className="size-7" />
                  {p.name}
                </span>
                <ArrowUpRight aria-hidden className="size-5 transition-transform duration-500 group-hover:rotate-45" />
              </span>
              <p className="mt-8 text-lg leading-relaxed text-muted">{p.overview}</p>
              {p.status === 'expected' && <span className="mt-6 text-sm text-muted">Expected</span>}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** One of the product's pictures (productArt in data/site.js): how, who or faq. */
export const ProductArt = ({product, part, className}) =>
  productArt[product.slug]?.[part] ? <ArtFigure {...productArt[product.slug][part]} className={className} /> : null;

/** How it works: a dark band with steps across, or a paper timeline down the page. */
export function How({product, variant = 'steps', n}) {
  if (variant === 'timeline') {
    return (
      <Section id="how">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeader n={n} label="How it works" title={titleFor(product, 'how', 'Step by / step.')} />
            <ProductArt product={product} part="how" className="mt-12" />
          </div>
          <ol className="relative border-l border-rule lg:col-span-7">
            {product.steps.map((s, i) => (
              <li key={s.title} className="relative pb-12 pl-10 last:pb-0" data-reveal>
                <span
                  aria-hidden
                  className={`absolute top-1 -left-[9px] size-[17px] rounded-full border-2 ${
                    i === product.steps.length - 1 ? 'border-accent bg-accent' : 'border-ink bg-paper'
                  }`}
                />
                <span className="text-sm text-muted tabular-nums">
                  Step {String(i + 1).padStart(2, '0')}
                  {s.time && ` · ${s.time}`}
                </span>
                <h3 className="mt-2 text-2xl">{s.title}</h3>
                <p className="mt-2 max-w-lg leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </Section>
    );
  }
  return (
    <section id="how" className="inverse py-28 md:py-40">
      <div className="container-x">
        <Label n={n}>How it works</Label>
        <Heading
          text={titleFor(product, 'how', 'From first click / to done.')}
          className="h-section mt-6 mb-12"
          data-lines
        />
        <ProductArt product={product} part="how" className="mb-20 max-w-3xl" />
        <Steps steps={product.steps} />
      </div>
    </section>
  );
}
