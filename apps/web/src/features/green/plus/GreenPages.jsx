// Pirento Green's public pages: a drive's record (/green/drives/:slug), the map of planting sites (/green/map), the
// page of someone trees were planted for (/green/gift/:token) and a team's totals (/green/teams/:code). They show
// trees, sites and survival, never a person or an amount paid.
import {useRef} from 'react';
import {Link, useParams} from 'react-router-dom';
import {MapPin} from 'lucide-react';
import {osmEmbed, osmLink} from '@pirento/shared';
import {PageHero} from '../../../components/PageHero';
import {StatsRow} from '../../../components/ui/Blocks';
import {Button} from '../../../components/ui/Button';
import {Section} from '../../../components/ui/Heading';
import {greenPlus} from '../../../data/site';
import {useApi} from '../../../lib/api/useApi';
import {formatDay, inr} from '../../../lib/format';
import {usePageMotion} from '../../../lib/motion';
import {usePageMeta} from '../../../lib/page';

const pct = (s) => (s?.pct == null ? greenPlus.drive.noSurvival : `${s.pct}%`);

function MapFrame({point, title}) {
  return (
    <div className="overflow-hidden rounded-[22px] border border-rule">
      <iframe title={title} src={osmEmbed(point)} loading="lazy" className="block h-72 w-full md:h-96" />
    </div>
  );
}

function Sites({sites}) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {sites.map((s) => (
        <li key={`${s.slug ?? ''}${s.site}`} className="flex gap-4 rounded-[18px] border border-rule p-5" data-reveal>
          <MapPin aria-hidden className="mt-1 size-4 shrink-0" />
          <span className="min-w-0">
            <span className="block font-medium break-words">{s.site}</span>
            <span className="block text-sm text-muted">
              {greenPlus.map.trees(s.trees)}
              {s.drive && ` · ${s.drive}`}
              {s.plantedOn && ` · ${formatDay(s.plantedOn)}`}
            </span>
            {s.point && (
              <a
                href={osmLink(s.point)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 block text-sm underline underline-offset-4"
              >
                {greenPlus.map.open}
              </a>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DrivePage() {
  const {slug} = useParams();
  const {data: d, error} = useApi(`/orders/green/drives/${encodeURIComponent(slug)}`);
  const ref = useRef(null);
  const copy = greenPlus.drive;
  usePageMotion(ref, [Boolean(d)]);
  usePageMeta({title: d ? `${d.name} — Pirento Green` : 'Plantation drive — Pirento Green'});
  if (error) return <Gone text={error.message} />;
  if (!d) return <div className="min-h-dvh" />;
  const first = d.sites.find((s) => s.point);
  return (
    <div ref={ref}>
      <PageHero label={copy.label} title={d.name} intro={d.about ?? undefined}>
        <div className="mt-8 flex flex-wrap gap-3" data-hero-fade>
          {d.price && (
            <Button to={`/services/${d.slug}`} variant="accent">
              {copy.sponsor} · {inr(d.price)}
            </Button>
          )}
        </div>
      </PageHero>
      <Section className="pt-0! md:pt-0!">
        <div className="space-y-12">
          <StatsRow
            stats={[
              {value: d.trees.toLocaleString('en-IN'), label: copy.stats.trees},
              {value: d.planted.toLocaleString('en-IN'), label: copy.stats.planted},
              {value: pct(d.survival), label: copy.stats.survival},
              {value: String(d.sites.length), label: copy.stats.sites},
            ]}
          />
          <dl className="grid gap-8 md:grid-cols-2" data-reveal>
            {d.partner && (
              <div>
                <dt className="eyebrow">{copy.partner}</dt>
                <dd className="mt-3 font-medium">{d.partner}</dd>
              </div>
            )}
            <div>
              <dt className="eyebrow">{copy.audit}</dt>
              <dd className="mt-3">
                {d.audit ? (
                  <>
                    {copy.auditBy(d.audit.by, formatDay(d.audit.on))}{' '}
                    <a href={d.audit.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                      {copy.auditReport}
                    </a>
                  </>
                ) : (
                  <span className="text-muted">{copy.noAudit}</span>
                )}
              </dd>
            </div>
          </dl>
          {first && <MapFrame point={first.point} title={`Map of ${first.site}`} />}
          {d.sites.length > 0 && (
            <div className="space-y-4">
              <p className="eyebrow">{copy.sites}</p>
              <Sites sites={d.sites} />
            </div>
          )}
        </div>
      </Section>
    </div>
  );
}

export function GreenMap() {
  const {data, error} = useApi('/orders/green/map');
  const ref = useRef(null);
  const copy = greenPlus.map;
  usePageMotion(ref, [Boolean(data)]);
  usePageMeta({title: 'The map — Pirento Green', description: copy.intro});
  return (
    <div ref={ref}>
      <PageHero label={copy.label} title={copy.title} intro={copy.intro} />
      <Section className="pt-0! md:pt-0!">
        <div className="space-y-10">
          {error && <p className="text-muted">⚠ {error.message}</p>}
          {data?.length === 0 && <p className="text-muted">{copy.empty}</p>}
          {data?.[0] && <MapFrame point={data[0].point} title={`Map of ${data[0].site}`} />}
          {data?.length > 0 && <Sites sites={data} />}
        </div>
      </Section>
    </div>
  );
}

function Gone({text}) {
  return (
    <div>
      <PageHero label="Pirento Green" title="Not here." intro={text} />
    </div>
  );
}

export function GreenGiftPage() {
  const {token} = useParams();
  const {data: g, error} = useApi(`/orders/green/gift/${encodeURIComponent(token)}`);
  const ref = useRef(null);
  const copy = greenPlus.giftPage;
  usePageMotion(ref, [Boolean(g)]);
  usePageMeta({title: 'Trees planted for you — Pirento Green'});
  if (error) return <Gone text={copy.gone} />;
  if (!g) return <div className="min-h-dvh" />;
  return (
    <div ref={ref}>
      <PageHero label="Pirento Green" title={copy.title} intro={copy.hello(g.name, g.from)} />
      <Section className="pt-0! md:pt-0!">
        <div className="max-w-3xl space-y-8">
          {g.message && (
            <blockquote className="border-l-2 border-ink pl-5 text-lg" data-reveal>
              {g.message}
            </blockquote>
          )}
          <div className="body space-y-2" data-reveal>
            <p className="font-medium text-ink">{copy.trees(g.trees, g.drive)}</p>
            <p>{g.planted ? copy.planted(g.site, g.plantedOn && formatDay(g.plantedOn)) : copy.waiting}</p>
            {g.check && <p>{copy.check(g.check)}</p>}
          </div>
          {g.point && <MapFrame point={g.point} title={`Map of ${g.site}`} />}
          <div className="flex flex-wrap gap-3">
            {g.certificate && (
              <Button to={`/verify/${g.certificate}`} variant="outline">
                {copy.certificate}
              </Button>
            )}
            <Button to={`/green/drives/${g.slug}`} variant="outline">
              {greenPlus.drive.label}
            </Button>
            <Button to="/green#services" variant="accent">
              {copy.plant}
            </Button>
          </div>
        </div>
      </Section>
    </div>
  );
}

export function TeamPage() {
  const {code} = useParams();
  const {data: t, error} = useApi(`/orders/green/teams/${encodeURIComponent(code)}`);
  const ref = useRef(null);
  const copy = greenPlus.teamPage;
  const stats = greenPlus.teams.stats;
  usePageMotion(ref, [Boolean(t)]);
  usePageMeta({title: t ? `${t.name} — Pirento Green` : 'Team — Pirento Green'});
  if (error) return <Gone text={copy.gone} />;
  if (!t) return <div className="min-h-dvh" />;
  return (
    <div ref={ref}>
      <PageHero label={`${copy.label} · ${t.kind}`} title={t.name} intro={copy.since(formatDay(t.since))} />
      <Section className="pt-0! md:pt-0!">
        <div className="space-y-10">
          <StatsRow
            stats={[
              {value: String(t.members), label: stats.members},
              {value: t.trees.toLocaleString('en-IN'), label: stats.trees},
              {value: t.planted.toLocaleString('en-IN'), label: stats.planted},
              {value: pct(t.survival), label: stats.survival},
            ]}
          />
          {t.drives.length > 0 && (
            <div>
              <p className="eyebrow">{copy.drives}</p>
              <ul className="mt-4 border-t border-rule">
                {t.drives.map((d) => (
                  <li key={d.slug} className="border-b border-rule py-4">
                    <Link to={`/green/drives/${d.slug}`} className="font-medium underline-offset-4 hover:underline">
                      {d.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-sm text-muted">
            <Link to="/green/dashboard/teams" className="underline underline-offset-4">
              {copy.join}
            </Link>
          </p>
        </div>
      </Section>
    </div>
  );
}
