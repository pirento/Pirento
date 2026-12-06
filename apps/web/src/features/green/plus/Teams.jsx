// Green → Teams: make a team or join one by its code, see everyone's trees added up (never who planted what), share
// its public page, and download your own year as CSV.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {TEAM_KINDS, financialYear} from '@pirento/shared';
import {StatsRow} from '../../../components/ui/Blocks';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {chip} from '../../../components/ui/chip';
import {greenPlus} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {saveFile} from '../../../lib/api/binary';
import {useApi} from '../../../lib/api/useApi';

const copy = greenPlus.teams;

function Team({t, onDone, onError}) {
  const act = async (fn) => {
    try {
      await fn();
      onDone();
    } catch (err) {
      onError(err.message);
    }
  };
  const url = `/orders/green/teams/${t._id}`;
  return (
    <li className="space-y-4 border-b border-rule py-6">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-medium">{t.name}</span>
        <span className="text-sm text-muted">
          {t.kind}
          {t.owner && ` · ${copy.owner}`}
        </span>
      </p>
      <StatsRow
        compact
        stats={[
          {value: String(t.members), label: copy.stats.members},
          {value: String(t.trees), label: copy.stats.trees},
          {value: String(t.planted), label: copy.stats.planted},
          {value: t.survival.pct === null ? '—' : `${t.survival.pct}%`, label: copy.stats.survival},
        ]}
      />
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="tabular-nums">{copy.share(t.code)}</span>
        {t.public && (
          <Link to={`/green/teams/${t.code}`} className="underline underline-offset-4">
            {copy.page}
          </Link>
        )}
        {t.owner && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4"
              checked={t.public}
              onChange={(e) => act(() => api(url, {method: 'PATCH', body: {public: e.target.checked}}))}
            />
            {copy.publicLabel}
          </label>
        )}
        <button
          onClick={() => (!t.owner || window.confirm(copy.confirmClose)) && act(() => api(url, {method: 'DELETE'}))}
          className="text-muted underline underline-offset-4 hover:text-ink"
        >
          {t.owner ? copy.close : copy.leave}
        </button>
      </p>
    </li>
  );
}

export function Teams() {
  const list = useApi('/orders/green/teams');
  const [form, setForm] = useState({name: '', kind: TEAM_KINDS[0], public: false});
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const now = 2000 + Number(financialYear().slice(0, 2));
  const [fy, setFy] = useState(now);
  const run = async (fn) => {
    setError('');
    try {
      await fn();
      list.reload();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };
  const create = async (e) => {
    e.preventDefault();
    if (await run(() => api('/orders/green/teams', {method: 'POST', body: form}))) setForm({...form, name: ''});
  };
  const join = async (e) => {
    e.preventDefault();
    if (await run(() => api('/orders/green/teams/join', {method: 'POST', body: {code}}))) setCode('');
  };

  return (
    <div className="space-y-12">
      <p className="body -mt-2">{copy.intro}</p>
      {list.data?.length === 0 && <p className="text-muted">{copy.empty}</p>}
      {list.data?.length > 0 && (
        <ul className="border-t border-rule">
          {list.data.map((t) => (
            <Team key={t._id} t={t} onDone={list.reload} onError={setError} />
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
      <div className="grid gap-10 lg:grid-cols-2">
        <form onSubmit={create} className="space-y-5 rounded-[22px] border border-rule p-6 md:p-8">
          <p className="eyebrow">{copy.create}</p>
          <Field
            label={copy.name}
            required
            minLength={2}
            maxLength={80}
            value={form.name}
            onChange={(e) => setForm({...form, name: e.target.value})}
          />
          <fieldset>
            <legend className="text-sm font-medium">{copy.kind}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {TEAM_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={form.kind === k}
                  onClick={() => setForm({...form, kind: k})}
                  className={chip(form.kind === k)}
                >
                  {k}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={form.public}
              onChange={(e) => setForm({...form, public: e.target.checked})}
            />
            {copy.publicLabel}
          </label>
          <Button type="submit" variant="outline" icon={null}>
            {copy.create}
          </Button>
        </form>
        <div className="space-y-10">
          <form onSubmit={join} className="space-y-5 rounded-[22px] border border-rule p-6 md:p-8">
            <p className="eyebrow">{copy.join}</p>
            <Field
              label={copy.code}
              required
              maxLength={20}
              autoCapitalize="characters"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button type="submit" variant="outline" icon={null}>
              {copy.joinButton}
            </Button>
          </form>
          <div className="space-y-4 rounded-[22px] border border-rule p-6 md:p-8">
            <p className="eyebrow">{copy.report}</p>
            <p className="text-sm text-muted">{copy.reportIntro}</p>
            <div className="flex flex-wrap gap-2">
              {[now, now - 1, now - 2].map((y) => (
                <button
                  key={y}
                  type="button"
                  aria-pressed={fy === y}
                  onClick={() => setFy(y)}
                  className={chip(fy === y)}
                >
                  {y}–{String(y + 1).slice(2)}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              icon={null}
              onClick={() =>
                saveFile(`/orders/green/report?fy=${fy}`, `pirento-green-${fy}-${String(fy + 1).slice(2)}.csv`).catch(
                  (e) => setError(e.message),
                )
              }
            >
              {copy.download}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
