// /status: each part of Pirento up or down, from the gateway's public health check (kept 30 seconds there).
import {useRef} from 'react';
import {CheckCircle2, XCircle} from 'lucide-react';
import {PageHero} from '../../components/PageHero';
import {Section} from '../../components/ui/Heading';
import {statusPage as copy} from '../../data/site';
import {useApi} from '../../lib/api/useApi';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';

export function Status() {
  const ref = useRef(null);
  const {data, error, loading} = useApi('/status', {every: 30_000});
  usePageMotion(ref);
  usePageMeta({title: 'Pirento status', description: 'Whether each part of Pirento is working right now.'});
  const down = data?.services.filter((s) => !s.ok).length ?? 0;
  return (
    <div ref={ref}>
      <PageHero label={copy.label} title={copy.title} hl="working?" intro={copy.intro} />
      <Section className="pt-0! md:pt-0!">
        <div className="max-w-3xl">
          {error && <p role="alert">⚠ {copy.failed}</p>}
          {!error && data && (
            <p role="status" className="display text-2xl">
              {down ? copy.someDown(down) : copy.allUp}
            </p>
          )}
          {data && (
            <p className="mt-2 text-sm text-muted">
              {copy.checked(new Date(data.at).toLocaleTimeString('en-IN', {timeStyle: 'short'}))}
            </p>
          )}
          <ul className="mt-8 divide-y divide-rule rounded-[22px] border border-rule" aria-busy={loading}>
            {(data?.services ?? []).map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-4 px-5 py-4">
                <span>{copy.names[s.name] ?? s.name}</span>
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  {s.ok ? (
                    <CheckCircle2 aria-hidden className="size-4 text-accent" />
                  ) : (
                    <XCircle aria-hidden className="size-4" />
                  )}
                  {s.ok ? copy.up : copy.down}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </div>
  );
}
