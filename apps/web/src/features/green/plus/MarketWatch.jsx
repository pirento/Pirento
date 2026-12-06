// Under the carbon market: a person's price alerts and limit orders (run by the green service each time the team sets
// a price, `lib/watch.js`), and their trades as CSV for a financial year.
import {useState} from 'react';
import {financialYear} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {chip} from '../../../components/ui/chip';
import {greenPlus} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {saveFile} from '../../../lib/api/binary';
import {useApi} from '../../../lib/api/useApi';
import {credits, rupees} from '../money';

const copy = greenPlus.watch;
const paise = (v) => Math.round(Number(v) * 100);

function Choice({options, value, onChange, label}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={chip(value === v)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function MarketWatch({onTraded}) {
  const watch = useApi('/green/watch');
  const [alert, setAlert] = useState({dir: 'above', price: ''});
  const [limit, setLimit] = useState({side: 'buy', units: '1', limit: ''});
  const [error, setError] = useState('');
  const now = 2000 + Number(financialYear().slice(0, 2));
  const run = async (fn) => {
    setError('');
    try {
      await fn();
      watch.reload();
      onTraded?.();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };
  const addAlert = async (e) => {
    e.preventDefault();
    if (await run(() => api('/green/alerts', {method: 'POST', body: {dir: alert.dir, price: paise(alert.price)}})))
      setAlert({...alert, price: ''});
  };
  const addLimit = async (e) => {
    e.preventDefault();
    const body = {side: limit.side, units: paise(limit.units), limit: paise(limit.limit)};
    if (await run(() => api('/green/limits', {method: 'POST', body}))) setLimit({...limit, limit: ''});
  };
  const w = watch.data;

  return (
    <div className="space-y-8">
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-5">
          <p className="eyebrow">{copy.alerts}</p>
          <p className="text-sm text-muted">{copy.alertsIntro}</p>
          <form onSubmit={addAlert} className="space-y-4">
            <Choice
              label={copy.alerts}
              value={alert.dir}
              onChange={(dir) => setAlert({...alert, dir})}
              options={[
                ['above', copy.above],
                ['below', copy.below],
              ]}
            />
            <Field
              label={copy.price}
              type="number"
              min="0.01"
              step="0.01"
              required
              value={alert.price}
              onChange={(e) => setAlert({...alert, price: e.target.value})}
            />
            <Button type="submit" variant="outline" icon={null}>
              {copy.add}
            </Button>
          </form>
          <ul className="border-t border-rule text-sm">
            {w?.alerts.map((a) => (
              <li key={a._id} className="flex items-center justify-between gap-3 border-b border-rule py-3">
                <span>
                  {a.dir === 'above' ? copy.above : copy.below} {rupees(a.price)}
                  {!a.active && <span className="text-muted"> · {copy.fired}</span>}
                </span>
                <button
                  onClick={() => run(() => api(`/green/alerts/${a._id}`, {method: 'DELETE'}))}
                  className="text-muted underline underline-offset-4 hover:text-ink"
                >
                  {copy.remove}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-5">
          <p className="eyebrow">{copy.limits}</p>
          <p className="text-sm text-muted">{copy.limitsIntro}</p>
          <form onSubmit={addLimit} className="space-y-4">
            <Choice
              label={copy.limits}
              value={limit.side}
              onChange={(side) => setLimit({...limit, side})}
              options={[
                ['buy', 'Buy'],
                ['sell', 'Sell'],
              ]}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={copy.units}
                type="number"
                min="0.01"
                step="0.01"
                required
                value={limit.units}
                onChange={(e) => setLimit({...limit, units: e.target.value})}
              />
              <Field
                label={copy.limit}
                type="number"
                min="0.01"
                step="0.01"
                required
                value={limit.limit}
                onChange={(e) => setLimit({...limit, limit: e.target.value})}
              />
            </div>
            <Button type="submit" variant="outline" icon={null}>
              {copy.place}
            </Button>
          </form>
          <ul className="border-t border-rule text-sm">
            {w?.limits.map((o) => (
              <li key={o._id} className="flex items-center justify-between gap-3 border-b border-rule py-3">
                <span className="min-w-0">
                  {o.side === 'buy' ? 'Buy' : 'Sell'} {credits(o.units)} at {rupees(o.limit)}
                  <span className="text-muted">
                    {' · '}
                    {copy.status[o.status]}
                    {o.reason && `: ${o.reason}`}
                  </span>
                </span>
                {o.status === 'open' && (
                  <button
                    onClick={() => run(() => api(`/green/limits/${o._id}/cancel`, {method: 'POST'}))}
                    className="shrink-0 text-muted underline underline-offset-4 hover:text-ink"
                  >
                    {copy.cancel}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="flex flex-wrap items-center gap-3 text-sm">
        <span className="eyebrow">{copy.csv}</span>
        {[now, now - 1].map((y) => (
          <button
            key={y}
            onClick={() =>
              saveFile(`/green/trades.csv?fy=${y}`, `pirento-green-credits-${y}-${String(y + 1).slice(2)}.csv`).catch(
                (e) => setError(e.message),
              )
            }
            className={chip(false)}
          >
            {y}–{String(y + 1).slice(2)}
          </button>
        ))}
      </p>
    </div>
  );
}
