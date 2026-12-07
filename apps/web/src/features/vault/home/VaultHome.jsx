// Vault's home: what a person can keep (from VAULT_KINDS), what is free (VAULT_FREE) and what happens if they go
// quiet (from LEGACY).
import {LEGACY, VAULT_FREE, VAULT_KINDS, VAULT_LIMITS} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';

const copy = productHome.vault;

export function VaultKeep({n}) {
  const groups = Object.entries(Object.groupBy(VAULT_KINDS, (k) => k.group));
  return (
    <Section id="keep">
      <SectionHeader n={n} label={copy.keep.label} title={copy.keep.title} intro={copy.keep.intro} />
      <ul className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {groups.map(([group, kinds]) => (
          <li key={group} className="rounded-[22px] border border-rule bg-paper p-8" data-reveal>
            <span className="flex items-center justify-between">
              <h3 className="text-2xl">{group}</h3>
              <span className="rounded-full bg-tint-strong px-3 py-1 text-sm tabular-nums">{kinds.length}</span>
            </span>
            <span className="mt-6 flex flex-wrap gap-2">
              {kinds.map((k) => (
                <span key={k.id} className="rounded-full border border-rule px-3 py-1 text-sm text-muted">
                  {k.label}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function VaultQuiet({n, inverse}) {
  return (
    <Section id="quiet" inverse={inverse}>
      <SectionHeader n={n} label={copy.quiet.label} title={copy.quiet.title} intro={copy.quiet.intro} />
      <ol className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {copy.quiet.steps.map((s, i) => (
          <li key={s.title} className="flex flex-col rounded-[22px] border border-rule bg-paper p-8" data-reveal>
            <span className="flex size-12 items-center justify-center rounded-full bg-tint-strong text-sm tabular-nums">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="mt-10 text-sm text-muted">{s.months(LEGACY)}</span>
            <h3 className="mt-2 text-2xl">{s.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{s.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function VaultFree({n}) {
  const free = productHome.vaultFree;
  return (
    <Section id="free">
      <SectionHeader n={n} label={free.label} title={free.title} />
      <dl className="mt-16 grid gap-4 md:grid-cols-3">
        {free.items.map((i) => (
          <div key={i.key} className="rounded-[22px] border border-rule bg-paper p-8" data-reveal>
            <dd className="num text-[clamp(3rem,6vw,4.5rem)]!">{VAULT_FREE[i.key]}</dd>
            <dt className="mt-4 text-lg leading-snug">{i.label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-8 text-lg">{free.files(VAULT_LIMITS)}</p>
      <p className="mt-2 max-w-2xl text-muted">{free.plans}</p>
    </Section>
  );
}
