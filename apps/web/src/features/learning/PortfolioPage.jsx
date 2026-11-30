// /intern/u/:handle: an intern's public page, switched on by them. Certificates link to /verify; paid work shows
// what and for whom, never the pay.
import {useRef} from 'react';
import {Link, useParams} from 'react-router-dom';
import {PageHero} from '../../components/PageHero';
import {Section} from '../../components/ui/Heading';
import {Tag} from '../../components/ui/Tag';
import {useApi} from '../../lib/api/useApi';
import {formatDay} from '../../lib/format';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';
import {NotFound} from '../ecosystem/NotFoundPage';
import {internGrowth} from '../../data/site';

const copy = internGrowth.page;

export function Portfolio() {
  const {handle} = useParams();
  const page = useApi(`/learning/u/${encodeURIComponent(handle)}`);
  const ref = useRef(null);
  usePageMotion(ref, [Boolean(page.data)]);
  const p = page.data;
  usePageMeta({title: p ? `${p.name} · Pirento Intern` : 'Pirento Intern', description: p?.headline});
  if (page.error) return <NotFound />;
  if (!p) return <div className="min-h-dvh" />;
  return (
    <div ref={ref}>
      <PageHero label="Pirento Intern" title={p.name} intro={p.headline || p.about}>
        {p.skills.length > 0 && (
          <ul className="mt-8 flex flex-wrap gap-2" data-hero-fade>
            {p.skills.map((s) => (
              <li key={s}>
                <Tag tone="rule">{s}</Tag>
              </li>
            ))}
          </ul>
        )}
      </PageHero>
      <Section>
        <div className="grid gap-12 lg:grid-cols-2">
          {p.headline && p.about && <p className="body whitespace-pre-wrap lg:col-span-2">{p.about}</p>}
          <div data-reveal>
            <h2 className="text-2xl">{copy.certificates}</h2>
            <ul className="mt-4 border-t border-rule">
              {p.certificates.map((c) => (
                <li key={c.code} className="flex items-center justify-between gap-3 border-b border-rule py-3">
                  <span>
                    {c.trackName}
                    {c.company && <span className="text-muted"> · {c.company}</span>}
                  </span>
                  <Link to={`/verify/${c.code}`} className="text-sm underline underline-offset-4">
                    {c.code}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {(p.projects.length > 0 || p.work.length > 0) && (
            <div data-reveal>
              <h2 className="text-2xl">{copy.work}</h2>
              <ul className="mt-4 border-t border-rule">
                {p.projects.map((x) => (
                  <li key={x.title} className="border-b border-rule py-3">
                    {x.link ? (
                      <a href={x.link} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                        {x.title}
                      </a>
                    ) : (
                      x.title
                    )}
                  </li>
                ))}
                {p.work.map((w) => (
                  <li key={`${w.title}-${w.at}`} className="border-b border-rule py-3">
                    {w.title} <span className="text-muted">· {copy.paidWork(w.source, formatDay(w.at))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Section>
    </div>
  );
}
