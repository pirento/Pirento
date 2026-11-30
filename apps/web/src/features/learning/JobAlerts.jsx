// Intern → Openings: up to three saved searches; a new opening that fits is sent by email and WhatsApp.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {internGrowth} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';

const copy = internGrowth.alerts;
const select = 'mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3';
const EMPTY = {track: '', mode: '', kind: '', keyword: ''};

export function JobAlerts({tracks = []}) {
  const list = useApi('/learning/alerts');
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  const run = async (fn) => {
    setError('');
    try {
      await fn();
      list.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const label = (a) => [a.track, a.mode, a.kind, a.keyword && `“${a.keyword}”`].filter(Boolean).join(' · ');
  return (
    <div className="space-y-6">
      <p className="body">{copy.intro}</p>
      <ul className="border-t border-rule text-sm">
        {list.data?.map((a) => (
          <li key={a._id} className="flex items-center justify-between gap-3 border-b border-rule py-3">
            <span>{label(a)}</span>
            <button
              onClick={() => run(() => api(`/learning/alerts/${a._id}`, {method: 'DELETE'}))}
              className="underline"
            >
              {copy.remove}
            </button>
          </li>
        ))}
      </ul>
      {(list.data?.length ?? 0) < 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api('/learning/alerts', {method: 'POST', body: f});
              setF(EMPTY);
            });
          }}
          className="grid gap-4 sm:grid-cols-4"
        >
          <label className="block">
            <span className="text-sm font-medium">{copy.track}</span>
            <select value={f.track} onChange={set('track')} className={select}>
              <option value="">{copy.any}</option>
              {tracks.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">{copy.mode}</span>
            <select value={f.mode} onChange={set('mode')} className={select}>
              {['', 'remote', 'onsite', 'hybrid'].map((m) => (
                <option key={m} value={m}>
                  {m || copy.any}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">{copy.kind}</span>
            <select value={f.kind} onChange={set('kind')} className={select}>
              {['', 'internship', 'job'].map((m) => (
                <option key={m} value={m}>
                  {m || copy.any}
                </option>
              ))}
            </select>
          </label>
          <Field label={copy.keyword} maxLength={60} value={f.keyword} onChange={set('keyword')} />
          <div className="sm:col-span-4">
            <Button type="submit" icon={null}>
              {copy.add}
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
