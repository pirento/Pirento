// Admin → System → Rollouts (superadmins): open a feature step by step (off, the team, a share of people, all),
// kept in catalog Settings.rollouts and read by the browser through useRollout.
import {useState} from 'react';
import {ROLLOUTS} from '@pirento/shared';
import {Label} from '../../components/ui/Heading';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';

const MODES = [
  {id: 'off', label: 'Off'},
  {id: 'staff', label: 'The team only'},
  {id: 'some', label: 'A share of people'},
  {id: 'all', label: 'Everyone'},
];

export function Rollouts({n}) {
  const current = useApi('/catalog/settings');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saved = current.data?.rollouts ?? [];
  const of = (id) => saved.find((r) => r.id === id) ?? {id, mode: 'all', percent: 0};
  const save = async (next) => {
    setBusy(true);
    setError('');
    try {
      const rest = saved.filter((r) => r.id !== next.id);
      await api('/catalog/staff/rollouts', {method: 'PUT', body: {rollouts: [...rest, next]}});
      current.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-4">
      <Label n={n}>Rollouts</Label>
      <p className="text-sm text-muted">
        Open a feature to the team first, then to a share of signed-in people, then to everyone. A person stays in or
        out of a share as it grows. Every change is in the audit trail.
      </p>
      {(current.error || error) && (
        <p role="alert" className="text-sm">
          ⚠ {error || current.error.message}
        </p>
      )}
      <ul className="divide-y divide-rule rounded-[18px] border border-rule">
        {ROLLOUTS.map((f) => {
          const r = of(f.id);
          return (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
              <span className="min-w-0">
                <span className="block font-medium">{f.label}</span>
                <span className="text-sm text-muted">{f.about}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2 text-sm">
                <select
                  aria-label={`Who sees ${f.label}`}
                  className="rounded-[12px] border border-rule bg-paper px-3 py-2"
                  value={r.mode}
                  disabled={busy || !current.data}
                  onChange={(e) => save({...r, mode: e.target.value, percent: r.percent || 10})}
                >
                  {MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                {r.mode === 'some' && (
                  <label className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      defaultValue={r.percent}
                      disabled={busy}
                      aria-label={`Share of people who see ${f.label}`}
                      className="w-20 rounded-[12px] border border-rule bg-paper px-3 py-2"
                      onBlur={(e) => {
                        const percent = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                        if (percent !== r.percent) save({...r, percent});
                      }}
                    />
                    %
                  </label>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
