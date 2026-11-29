// Whether one vault item (a record, a password or a document) goes to the nominee, and how it is split between
// nominees (none: all to the Bharat ID nominee). Changing it needs the PIN typed just now and is logged.
import {useState} from 'react';
import {BHARAT_ID_NOMINEE, splitProblem} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {vaultCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {shown, useUnlock} from './unlock';

const copy = vaultCopy.split;

/** Shares per nominee for one item, adding up to 100. */
function Split({type, item, onDone}) {
  const guard = useUnlock();
  const people = useApi('/vault/people');
  const [shares, setShares] = useState(() => Object.fromEntries((item.to ?? []).map((t) => [t.id, String(t.share)])));
  const [error, setError] = useState('');
  const d = people.data;
  if (!d) return null;
  const who = [
    {id: BHARAT_ID_NOMINEE, name: copy.bharat(d.bharatIdNominee?.name)},
    ...d.people.filter((p) => p.role === 'nominee').map((p) => ({id: p._id, name: `${p.name} (${p.relation})`})),
  ];
  const to = Object.entries(shares)
    .filter(([, v]) => Number(v) > 0)
    .map(([id, v]) => ({id, share: Number(v)}));
  const total = to.reduce((n, t) => n + t.share, 0);
  const save = async (next) => {
    const problem = splitProblem(next);
    if (problem) return setError(problem);
    setError('');
    try {
      await guard((headers) =>
        api(`/vault/${type}/${item._id}/release`, {method: 'PATCH', body: {release: true, to: next}, headers}),
      );
      onDone();
    } catch (err) {
      setError(shown(err));
    }
  };
  return (
    <div className="mt-3 basis-full rounded-[14px] border border-rule p-4">
      <p className="text-sm font-medium">{copy.title}</p>
      {who.length === 1 && <p className="mt-2 text-muted">{copy.none}</p>}
      <ul className="mt-3 space-y-2">
        {who.map((w) => (
          <li key={w.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate">{w.name}</span>
            <input
              aria-label={`${w.name} share`}
              inputMode="numeric"
              maxLength={3}
              value={shares[w.id] ?? ''}
              onChange={(e) => setShares((x) => ({...x, [w.id]: e.target.value.replace(/\D/g, '')}))}
              className="w-16 rounded-full border border-rule bg-paper px-3 py-1 text-right"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-muted">{copy.total(total)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button icon={null} onClick={() => save(to)}>
          {copy.save}
        </Button>
        <Button variant="outline" icon={null} onClick={() => save([])}>
          {copy.clear}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

export function ReleaseSwitch({type, item, onChange}) {
  const guard = useUnlock();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [splitting, setSplitting] = useState(false);
  const on = Boolean(item.release);
  const flip = async () => {
    setError('');
    setBusy(true);
    try {
      await guard((headers) =>
        api(`/vault/${type}/${item._id}/release`, {method: 'PATCH', body: {release: !on, to: item.to ?? []}, headers}),
      );
      onChange?.();
    } catch (err) {
      setError(shown(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy}
        onClick={flip}
        className={`relative h-5 w-9 rounded-full border transition-colors ${on ? 'border-accent bg-accent' : 'border-rule bg-stone'}`}
      >
        <span
          aria-hidden
          className={`absolute top-0.5 size-3.5 rounded-full bg-paper transition-[left] ${on ? 'left-[1.1rem]' : 'left-0.5'}`}
        />
        <span className="sr-only">{vaultCopy.records.release}</span>
      </button>
      <span className={on ? 'text-ink' : 'text-muted'}>{vaultCopy.records.release}</span>
      {on && (
        <button type="button" onClick={() => setSplitting(!splitting)} className="underline underline-offset-4">
          {copy.open}
          {item.to?.length > 0 && ` (${item.to.length})`}
        </button>
      )}
      {error && <span role="alert">⚠ {error}</span>}
      {splitting && (
        <Split
          type={type}
          item={item}
          onDone={() => {
            setSplitting(false);
            onChange?.();
          }}
        />
      )}
    </span>
  );
}
