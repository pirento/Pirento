// Admin → Pirento Black. Documents: every paper paid for, out for signing or ready (number, status, code; never the
// answers). Professionals: CAs, advocates and tax professionals to check (approve, turn down, pause with a reason),
// and their daily bills. Filings: returns filed through the ERI and GSP (status and acknowledgement, never the
// figures). Prices and e-stamps (finance and superadmins): each document's price, the price of each piece of work
// professionals do for clients and their daily limit, and the e-stamps Pirento keeps with Digio.
import {useState} from 'react';
import {
  BLACK_DOCS,
  CLIENT_SERVICES,
  CLIENT_TYPES,
  PRICED_WORK,
  PRO_KINDS,
  STATE_NAMES,
  WORK_KINDS,
} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {chip} from '../../components/ui/chip';
import {DeclarationLink} from '../identity/DeclarationLink';
import {blackBooks, blackPro, blackStudio} from '../../data/site';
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

const PRO_STATUS = {requested: 'To check', approved: 'Approved', rejected: 'Not approved', paused: 'Paused'};
const MOVES = {requested: ['approved', 'rejected'], approved: ['paused'], paused: ['approved']};
const MOVE_LABEL = {approved: 'Approve', rejected: 'Turn down', paused: 'Pause'};

function Pro({p, onDone}) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [clients, setClients] = useState(null);
  const move = async (status) => {
    setNote('');
    try {
      await api(`/black/staff/pros/${p._id}`, {method: 'PATCH', body: {status, ...(reason && {reason})}});
      onDone();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <li className="space-y-3 border-b border-rule py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-medium break-words">
            {p.name}
            {p.firm && ` · ${p.firm}`}
          </span>
          <span className="block text-muted break-words">
            {PRO_KINDS[p.kind]?.label} · {PRO_KINDS[p.kind]?.reg}: {p.regNo}
            {p.council && ` · ${p.council}`} · PAN {p.pan}
            {p.mobile && ` · ${p.mobile}`}
          </span>
          <span className="block text-muted">
            {PRO_STATUS[p.status]} · {p.clients} client{p.clients === 1 ? '' : 's'}
            {p.held && ' · held: bill unpaid'}
            {p.owed > 0 && ` · owes ${inr(p.owed / 100)}`}
            {p.bharatId === false && ' · no issued Bharat ID yet: cannot be approved'}
            {p.bharatId === true && ' · Bharat ID issued'}
            {!p.certificate && ' · no certificate yet: cannot be approved'}
            {p.reason && ` · ${p.reason}`}
          </span>
          {p.certificate && (
            <DeclarationLink
              path={`/api/black/staff/pros/${p._id}/certificate`}
              label={`Certificate: ${p.certificate.name}`}
              file={p.certificate.name}
            />
          )}
        </span>
        <button
          type="button"
          className="underline underline-offset-4"
          onClick={async () => setClients((await api(`/black/staff/pros/${p._id}/clients`)).data ?? [])}
        >
          Clients
        </button>
      </div>
      {clients && (
        <ul className="space-y-1 text-muted">
          {clients.length === 0 && <li>None.</li>}
          {clients.map((c) => (
            <li key={c._id}>
              {[
                c.name,
                CLIENT_TYPES[c.type]?.label,
                blackPro.clients.via[c.via],
                c.status,
                (c.services ?? []).map((x) => CLIENT_SERVICES[x]?.label).join(', '),
                formatDate(c.createdAt),
              ]
                .filter(Boolean)
                .join(' · ')}
            </li>
          ))}
        </ul>
      )}
      {MOVES[p.status] && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full max-w-sm">
            <Field
              label="Reason (they read it; needed unless approving)"
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          {MOVES[p.status].map((to) => (
            <Button key={to} variant={to === 'approved' ? 'accent' : 'outline'} icon={null} onClick={() => move(to)}>
              {MOVE_LABEL[to]}
            </Button>
          ))}
        </div>
      )}
      {note && <p role="alert">{note}</p>}
    </li>
  );
}

function Pros() {
  const [status, setStatus] = useState('requested');
  const r = useApi(`/black/staff/pros${status ? `?status=${status}` : ''}`);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[...Object.keys(PRO_STATUS), ''].map((s) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className={chip(status === s)}>
            {s ? PRO_STATUS[s] : 'All'}
          </button>
        ))}
      </div>
      {r.error && <p className="text-muted">⚠ {r.error.message}</p>}
      <ul className="border-t border-rule">
        {r.data?.length === 0 && <li className="py-4 text-muted">None.</li>}
        {r.data?.map((p) => (
          <Pro key={p._id} p={p} onDone={r.reload} />
        ))}
      </ul>
    </div>
  );
}

function ProBills() {
  const [status, setStatus] = useState('');
  const r = useApi(`/black/staff/pro-bills${status ? `?status=${status}` : ''}`);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {['', 'failed', 'collecting', 'open', 'paid'].map((s) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className={chip(status === s)}>
            {s ? blackPro.bills.status[s] : 'All'}
          </button>
        ))}
      </div>
      {r.error && <p className="text-muted">⚠ {r.error.message}</p>}
      <ul className="border-t border-rule">
        {r.data?.length === 0 && <li className="py-4 text-muted">None.</li>}
        {r.data?.map((b) => (
          <li key={b._id} className="flex flex-wrap justify-between gap-3 border-b border-rule py-3 text-sm">
            <span className="min-w-0">
              <span className="block font-medium">
                #{b.no} · {b.pro} · {b.day}
              </span>
              <span className="block text-muted">
                {blackPro.bills.status[b.status]} {b.status === 'paid' && blackPro.bills.via[b.via]} · {b.count} piece
                {b.count === 1 ? '' : 's'} · tries {b.tries}
                {b.reason && ` · ${b.reason}`}
              </span>
            </span>
            <span className="tabular-nums">{inr(b.total / 100)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Filings() {
  const [status, setStatus] = useState('');
  const r = useApi(`/black/staff/filings${status ? `?status=${status}` : ''}`);
  const f = blackBooks.filing;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {['', 'submitted', 'filed', 'ready', 'failed'].map((s) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className={chip(status === s)}>
            {s ? f.status[s] : 'All'}
          </button>
        ))}
      </div>
      {r.error && <p className="text-muted">⚠ {r.error.message}</p>}
      <ul className="border-t border-rule">
        {r.data?.length === 0 && <li className="py-4 text-muted">None.</li>}
        {r.data?.map((x) => (
          <li key={x._id} className="flex flex-wrap justify-between gap-3 border-b border-rule py-3 text-sm">
            <span className="min-w-0">
              <span className="block font-medium">
                {f.names[x.kind]} · {x.period} ·{' '}
                {x.kind === 'itr' ? `${x.idNo.slice(0, 2)}XXXXX${x.idNo.slice(-3)}` : x.idNo}
              </span>
              <span className="block text-muted">
                {f.status[x.status]}
                {x.form && ` · ${x.form}`}
                {x.by && ' · by a professional'} · {formatDate(x.createdAt)}
                {x.reason && ` · ${x.reason}`}
              </span>
            </span>
            <span className="tabular-nums">
              {x.ack ?? ''} {x.price ? `· ${inr(x.price / 100)}` : ''}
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
  const [work, setWork] = useState(() =>
    Object.fromEntries(PRICED_WORK.map((k) => [k, rupees(settings.workPrices?.[k])])),
  );
  const [limit, setLimit] = useState(() => rupees(settings.proLimit));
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
          save({
            workPrices: Object.fromEntries(Object.entries(work).map(([k, v]) => [k, paise(v)])),
            proLimit: paise(limit),
          });
        }}
        className="space-y-4"
      >
        <p className="eyebrow">Professionals’ work for clients (₹, empty: not charged)</p>
        <p className="text-sm text-muted">
          Each piece of work a CA, advocate or tax professional does on a client’s books goes on their daily bill at
          these prices. Documents are charged at their own price above. The daily limit stops more charged work in one
          India day (empty: no limit).
        </p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {PRICED_WORK.map((k) => (
            <Field
              key={k}
              label={WORK_KINDS[k]}
              type="number"
              min="1"
              step="1"
              value={work[k]}
              onChange={(e) => setWork({...work, [k]: e.target.value})}
            />
          ))}
          <Field
            label="Daily limit per professional (₹)"
            type="number"
            min="1"
            step="1"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </div>
        <Button type="submit" variant="outline" icon={null}>
          Save work prices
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
  const tabs = [
    ['docs', 'Documents'],
    ['pros', 'Professionals'],
    ['bills', 'Daily bills'],
    ['filings', 'Filings'],
    ...(money ? [['prices', 'Prices and e-stamps']] : []),
  ];
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') ?? 'docs');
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
      {tab === 'pros' && <Pros />}
      {tab === 'bills' && <ProBills />}
      {tab === 'filings' && <Filings />}
      {tab === 'prices' && settings.data && <Prices settings={settings.data} onSaved={settings.reload} />}
    </div>
  );
}
