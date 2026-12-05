// Admin → Pirento Black. Documents: every paper paid for, out for signing or ready (number, status, code; never the
// answers). Prices and e-stamps (finance and superadmins): each document's price, and the e-stamps Pirento keeps with
// Digio per state (its value, Digio's tag, what the person pays). Later tabs hold filings and audits.
import {useState} from 'react';
import {BLACK_DOCS, STATE_NAMES} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {chip} from '../../components/ui/chip';
import {blackStudio} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';

const MONEY = ['finance', 'superadmin'];
const rupees = (paise) => (paise ? String(paise / 100) : '');
const paise = (v) => (v === '' ? null : Math.round(Number(v) * 100));

function Docs() {
  const [status, setStatus] = useState('');
  const {data, error} = useApi(`/black/staff/docs${status ? `?status=${status}` : ''}`);
  if (error) return <p className="text-muted">⚠ {error.message}</p>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {['', 'signing', 'ready', 'failed', 'draft'].map((s) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className={chip(status === s)}>
            {s ? blackStudio.status[s] : 'Paid'}
            {s && data?.counts?.[s] ? <span className="ml-1.5 tabular-nums opacity-70">{data.counts[s]}</span> : null}
          </button>
        ))}
      </div>
      <ul className="border-t border-rule">
        {data?.docs.length === 0 && <li className="py-4 text-muted">None.</li>}
        {data?.docs.map((d) => (
          <li
            key={d._id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3 text-sm"
          >
            <span className="min-w-0">
              <span className="block font-medium">
                #{d.no} · {d.title}
              </span>
              <span className="block text-muted">
                {blackStudio.status[d.status]} · {formatDate(d.paidAt ?? d.createdAt)}
                {d.stamp?.state && ` · e-stamp ${inr(d.stamp.value / 100)} ${d.stamp.state}`}
                {d.reason && ` · ${d.reason}`}
              </span>
            </span>
            <span className="tabular-nums">
              {d.code ?? ''} {d.price ? `· ${inr(d.price / 100)}` : ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Prices({settings, onSaved}) {
  const [prices, setPrices] = useState(() =>
    Object.fromEntries(BLACK_DOCS.map((d) => [d.id, rupees(settings.docPrices?.[d.id])])),
  );
  const [stamps, setStamps] = useState(() =>
    (settings.stamps ?? []).map((s) => ({...s, value: rupees(s.value), price: rupees(s.price)})),
  );
  const [note, setNote] = useState('');
  const save = async (body) => {
    setNote('');
    try {
      await api('/black/staff/settings', {method: 'PUT', body});
      setNote('Saved');
      onSaved();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const setStamp = (i, k, v) => setStamps(stamps.map((s, j) => (j === i ? {...s, [k]: v} : s)));
  return (
    <div className="space-y-12">
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({docPrices: Object.fromEntries(Object.entries(prices).map(([id, v]) => [id, paise(v)]))});
        }}
        className="space-y-4"
      >
        <p className="eyebrow">Document prices (₹, empty: not on sale)</p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {BLACK_DOCS.map((d) => (
            <Field
              key={d.id}
              label={d.title}
              type="number"
              min="1"
              step="1"
              value={prices[d.id]}
              onChange={(e) => setPrices({...prices, [d.id]: e.target.value})}
            />
          ))}
        </div>
        <Button type="submit" variant="outline" icon={null}>
          Save prices
        </Button>
      </form>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({stamps: stamps.map((s) => ({...s, value: paise(s.value), price: paise(s.price)}))});
        }}
        className="space-y-4"
      >
        <p className="eyebrow">E-stamps on offer</p>
        <p className="text-sm text-muted">
          One row per state and stamp value you keep with Digio: the value printed on the stamp, Digio’s tag for it, and
          what the person pays (at least the value). People choose from these; Pirento never works out a duty.
        </p>
        {stamps.map((s, i) => (
          <div key={i} className="grid items-end gap-3 rounded-[18px] border border-rule p-4 md:grid-cols-5">
            <label className="block">
              <span className="text-sm font-medium">State</span>
              <select
                value={s.state}
                onChange={(e) => setStamp(i, 'state', e.target.value)}
                className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-3 py-3"
              >
                {STATE_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="Stamp value (₹)"
              type="number"
              min="1"
              value={s.value}
              onChange={(e) => setStamp(i, 'value', e.target.value)}
            />
            <Field
              label="Digio tag"
              maxLength={80}
              value={s.tag}
              onChange={(e) => setStamp(i, 'tag', e.target.value)}
            />
            <Field
              label="Person pays (₹)"
              type="number"
              min="1"
              value={s.price}
              onChange={(e) => setStamp(i, 'price', e.target.value)}
            />
            <button
              type="button"
              onClick={() => setStamps(stamps.filter((_, j) => j !== i))}
              className="pb-3 text-sm text-muted underline underline-offset-4 hover:text-ink"
            >
              Remove
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            icon={null}
            onClick={() => setStamps([...stamps, {state: STATE_NAMES[0], value: '', tag: '', price: ''}])}
          >
            Add a stamp
          </Button>
          <Button type="submit" variant="outline" icon={null}>
            Save e-stamps
          </Button>
        </div>
      </form>
    </div>
  );
}

export function BlackAdmin({me}) {
  const money = MONEY.includes(me?.role);
  const settings = useApi('/black/staff/settings');
  const tabs = [['docs', 'Documents'], ...(money ? [['prices', 'Prices and e-stamps']] : [])];
  const [tab, setTab] = useState('docs');
  return (
    <div className="space-y-10">
      <div role="tablist" aria-label="Pirento Black" className="flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={chip(tab === id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'docs' && <Docs />}
      {tab === 'prices' && settings.data && <Prices settings={settings.data} onSaved={settings.reload} />}
    </div>
  );
}
