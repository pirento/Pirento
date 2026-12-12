// Admin → System (superadmins): every service's health and timed jobs, the kill switches that stop a money flow at
// once (KILL_SWITCHES in @pirento/shared; each service asks the catalog with isStopped), the launch checklist and
// gradual rollouts (Rollouts.jsx) and the webhook inbox (WebhookInbox.jsx).
import {useState} from 'react';
import {KILL_SWITCHES, LAUNCH_CHECKS, LAUNCH_GROUPS, launchState} from '@pirento/shared';
import {Label} from '../../components/ui/Heading';
import {Tag} from '../../components/ui/Tag';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {DataTable} from './DataTable';
import {Rollouts} from './Rollouts';
import {WebhookInbox} from './WebhookInbox';

const ago = (iso) => {
  if (!iso) return 'not yet';
  const min = Math.round((Date.now() - new Date(iso)) / 60_000);
  return min < 1 ? 'just now' : min < 120 ? `${min} min ago` : `${Math.round(min / 60)} h ago`;
};
const every = (ms) => (ms >= 3_600_000 ? `${ms / 3_600_000} h` : `${Math.round(ms / 60_000)} min`);

export function System() {
  const health = useApi('/system');
  const services = health.data?.services;
  const jobs = services?.flatMap((s) =>
    (s.jobs ?? []).map((j) => ({...j, service: s.name, key: `${s.name}:${j.name}`})),
  );
  return (
    <div className="max-w-5xl space-y-12">
      <Switches />
      <section className="space-y-4">
        <Label n={2}>Services</Label>
        <button type="button" onClick={health.reload} className="text-sm underline underline-offset-4">
          Check again
        </button>
        <DataTable
          error={health.error}
          rows={services}
          rowKey={(s) => s.name}
          columns={[
            {label: 'Service', cell: (s) => s.name},
            {label: 'State', cell: (s) => (s.ok ? <Tag>Up</Tag> : <Tag tone="accent">Down</Tag>)},
            {label: 'Answered in', right: true, cell: (s) => `${s.ms} ms`},
          ]}
        />
      </section>
      <section className="space-y-4">
        <Label n={3}>Timed jobs</Label>
        <p className="text-sm text-muted">
          From the copy of each service that answered; a failure also shows in its logs.
        </p>
        <DataTable
          error={health.error}
          rows={jobs}
          rowKey={(j) => j.key}
          empty="No timed jobs reported."
          columns={[
            {label: 'Job', cell: (j) => `${j.service} · ${j.name}`},
            {label: 'Every', cell: (j) => every(j.everyMs)},
            {label: 'Last run', cell: (j) => ago(j.lastAt)},
            {label: 'Took', right: true, cell: (j) => (j.lastMs === null ? '—' : `${j.lastMs} ms`)},
            {
              label: 'Result',
              cell: (j) =>
                j.lastError ? (
                  <span>
                    <Tag tone="accent">Failed</Tag> <span className="text-xs">{j.lastError}</span>
                  </span>
                ) : (
                  `${j.runs} runs, ${j.failures} failed`
                ),
            },
          ]}
        />
      </section>
      <Launch />
      <Rollouts n={5} />
      <WebhookInbox n={6} />
    </div>
  );
}

const STATE = {
  done: ['Done', 'rule'],
  missing: ['Missing', 'accent'],
  waiting: ['Waiting', 'accent'],
  off: ['Off', 'rule'],
  early: ['On before sign-off', 'accent'],
  unknown: ['No answer', 'accent'],
};

/** What must be true before each part goes live: sign-offs a superadmin ticks, keys read from each service. */
function Launch() {
  const live = useApi('/launch');
  const ticks = useApi('/catalog/staff/launch');
  const [error, setError] = useState('');
  const env = live.data?.env;
  const list = ticks.data?.ticks ?? [];
  const tick = async (c, done) => {
    const note = done ? prompt(`What was received for “${c.label}”? (the lawyer’s letter, the provider’s mail…)`) : '';
    if (note === null) return;
    setError('');
    try {
      await api(`/catalog/staff/launch/${c.id}`, {method: 'PUT', body: {done, note}});
      ticks.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const states = LAUNCH_CHECKS.map((c) => launchState(c, env, list));
  return (
    <section className="space-y-4">
      <Label n={4}>Launch checklist</Label>
      <p className="text-sm text-muted">
        {states.filter((s) => s === 'done').length} of {LAUNCH_CHECKS.length} done. Keys are read from each service as
        set or not; their values never leave it.
      </p>
      {(live.error || ticks.error || error) && (
        <p role="alert" className="text-sm">
          ⚠ {error || (live.error ?? ticks.error).message}
        </p>
      )}
      {LAUNCH_GROUPS.map((g) => (
        <div key={g}>
          <h3 className="mt-6 mb-3 font-medium">{g}</h3>
          <ul className="divide-y divide-rule rounded-[18px] border border-rule">
            {LAUNCH_CHECKS.filter((c) => c.group === g).map((c) => {
              const state = launchState(c, env, list);
              const t = list.find((x) => x.id === c.id);
              const manual = !c.env && !c.flag;
              const missing = c.env && env?.[c.service] ? c.env.filter((n) => !env[c.service][n]) : [];
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {c.label} <Tag tone={STATE[state][1]}>{STATE[state][0]}</Tag>
                    </span>
                    <span className="block text-sm text-muted">
                      {c.about ??
                        (c.flag ? `${c.flag} on the ${c.service} service` : `${c.env.join(', ')} on ${c.service}`)}
                    </span>
                    {missing.length > 0 && <span className="block text-sm">Not set: {missing.join(', ')}</span>}
                    {t && (
                      <span className="block text-xs text-muted">
                        Ticked by {t.by} on {new Date(t.at).toLocaleDateString('en-IN')}: {t.note}
                      </span>
                    )}
                  </span>
                  {manual && (
                    <button type="button" onClick={() => tick(c, !t)} className="text-sm underline underline-offset-4">
                      {t ? 'Take back' : 'Mark received'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Each switch stops one money flow at once; it never starts what the server's settings keep off. */
function Switches() {
  const current = useApi('/catalog/staff/switches');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const stopped = current.data?.stopped ?? [];
  const flip = async (id) => {
    const on = stopped.includes(id);
    if (!on && !confirm(`Stop ${KILL_SWITCHES.find((s) => s.id === id).label} now for everyone?`)) return;
    setBusy(true);
    setError('');
    try {
      await api('/catalog/staff/switches', {
        method: 'PUT',
        body: {stopped: on ? stopped.filter((s) => s !== id) : [...stopped, id]},
      });
      current.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-4">
      <Label n={1}>Kill switches</Label>
      <p className="text-sm text-muted">
        Stop a money flow at once, without a deploy. Every change is in the audit trail.
      </p>
      {(current.error || error) && (
        <p role="alert" className="text-sm">
          ⚠ {error || current.error.message}
        </p>
      )}
      <ul className="divide-y divide-rule rounded-[18px] border border-rule">
        {KILL_SWITCHES.map((s) => {
          const off = stopped.includes(s.id);
          return (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
              <span>
                <span className="block font-medium">
                  {s.label} {off && <Tag tone="accent">Stopped</Tag>}
                </span>
                <span className="text-sm text-muted">{s.about}</span>
              </span>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={!off}
                  disabled={busy || !current.data}
                  onChange={() => flip(s.id)}
                />
                Running
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
