// Black → Clients. A person gives their CA or advocate access to their books by the professional's code (and
// takes it back); a CA, advocate or tax professional with an issued Bharat ID asks our team to check them, then keeps a
// card per client (details and the services they give) and opens any client's books to work on them (workOn), charged
// to their daily bill.
import {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {CLIENT_SERVICES, CLIENT_TYPES, DUE_CHECKED, GST_FREQUENCY, PRO_KINDS, STATE_NAMES} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {chip} from '../../../components/ui/chip';
import {Field} from '../../../components/ui/Field';
import {TextArea} from '../../../components/ui/TextArea';
import {blackBooks, blackPro} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {Note, Select} from '../books/ui';
import {useWorkingOn, workOn} from './working';

const copy = blackPro;
const blank = {kind: 'ca', name: '', firm: '', regNo: '', council: '', pan: '', mobile: ''};

/** Sends a form body and shows the outcome; returns true when it went through. */
function useSend(setNote) {
  return async (path, opts, done) => {
    setNote('');
    try {
      const r = await api(path, opts);
      setNote(done?.(r) ?? '');
      return true;
    } catch (err) {
      setNote(`⚠ ${err.message}`);
      return false;
    }
  };
}

function Apply({pro, onDone}) {
  const [f, setF] = useState(() => ({...blank, ...(pro ?? {})}));
  const [note, setNote] = useState('');
  const send = useSend(setNote);
  const k = PRO_KINDS[f.kind];
  const set = (key) => (e) => setF({...f, [key]: e.target.value});
  return (
    <form
      className="space-y-4 rounded-[18px] border border-rule p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(Object.entries(f).filter(([key]) => key in blank));
        if (await send('/black/pro/apply', {method: 'POST', body}, () => copy.apply.sent)) onDone();
      }}
    >
      <p className="font-medium">{copy.apply.title}</p>
      <p className="text-sm text-muted">{copy.apply.body}</p>
      {pro?.status === 'rejected' && (
        <p className="text-sm">
          {copy.apply.status.rejected}: {pro.reason}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Select label={copy.apply.kind} value={f.kind} onChange={set('kind')}>
          {Object.entries(PRO_KINDS).map(([id, x]) => (
            <option key={id} value={id}>
              {x.label}
            </option>
          ))}
        </Select>
        <Field label={copy.apply.name} required maxLength={120} value={f.name} onChange={set('name')} />
        <Field label={k.reg} required maxLength={40} value={f.regNo} onChange={set('regNo')} />
        {f.kind === 'advocate' && (
          <Field label={copy.apply.council} required maxLength={120} value={f.council} onChange={set('council')} />
        )}
        <Field label={copy.apply.firm} maxLength={160} value={f.firm} onChange={set('firm')} />
        <Field
          label={copy.apply.pan}
          required
          maxLength={10}
          value={f.pan}
          onChange={(e) => setF({...f, pan: e.target.value.toUpperCase()})}
        />
        <Field label={copy.apply.mobile} inputMode="numeric" maxLength={10} value={f.mobile} onChange={set('mobile')} />
      </div>
      <Button type="submit" variant="outline" icon={null}>
        {copy.apply.send}
      </Button>
      <Note note={note} />
    </form>
  );
}

function Grant({givenTo, onDone}) {
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const send = useSend(setNote);
  return (
    <section className="space-y-4">
      <p className="eyebrow">{copy.grant.title}</p>
      <p className="text-sm text-muted">{copy.grant.body}</p>
      <ul className="border-t border-rule">
        {givenTo.length === 0 && <li className="py-3 text-sm text-muted">{copy.grant.none}</li>}
        {givenTo.map((p) => (
          <li key={p._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
            <span className="min-w-0 text-sm">
              <span className="block font-medium">{p.name}</span>
              <span className="block text-muted">
                {PRO_KINDS[p.kind]?.label} · {p.regNo}
                {p.firm && ` · ${p.firm}`}
              </span>
            </span>
            <button
              type="button"
              className="text-sm underline underline-offset-4"
              onClick={async () => {
                if (await send(`/black/pro/grant/${p._id}`, {method: 'DELETE'})) onDone();
              }}
            >
              {copy.grant.take}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await send('/black/pro/grant', {method: 'POST', body: {code}}, (r) => copy.grant.given(r.name));
          if (ok) (setCode(''), onDone());
        }}
      >
        <div className="w-full max-w-[14rem]">
          <Field
            label={copy.grant.code}
            required
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </div>
        <Button type="submit" variant="outline" icon={null}>
          {copy.grant.send}
        </Button>
      </form>
      <Note note={note} />
    </section>
  );
}

const emptyClient = {
  name: '',
  type: 'individual',
  pan: '',
  gstin: '',
  born: '',
  address: '',
  state: '',
  contact: '',
  email: '',
  mobile: '',
  gstFrequency: 'none',
  audit: false,
  services: [],
  notes: '',
};

/** Adds a client card, or edits one (`client`); a person's own account takes only services and notes. */
function ClientForm({client, onDone, onCancel}) {
  const [c, setC] = useState(() => ({...emptyClient, ...client}));
  const [note, setNote] = useState('');
  const send = useSend(setNote);
  const own = client?.via === 'granted';
  const set = (key, up) => (e) => setC({...c, [key]: up ? e.target.value.toUpperCase() : e.target.value});
  const pick = (x) =>
    setC({...c, services: c.services.includes(x) ? c.services.filter((y) => y !== x) : [...c.services, x]});
  const t = copy.clients;
  return (
    <form
      className="space-y-6 rounded-[18px] border border-rule p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(Object.keys(emptyClient).map((k) => [k, c[k]]));
        // A new card leaves empty answers out; an edit sends them so a cleared detail is cleared.
        const ok = client
          ? await send(`/black/pro/clients/${client._id}`, {method: 'PUT', body})
          : await send('/black/pro/clients', {
              method: 'POST',
              body: Object.fromEntries(Object.entries(body).filter(([, v]) => v !== '')),
            });
        if (ok) (client || setC(emptyClient), onDone());
      }}
    >
      <p className="font-medium">{client ? t.editTitle(client.name) : t.add}</p>
      {!client && <p className="text-sm text-muted">{t.addNote}</p>}
      {!own && (
        <>
          <fieldset className="space-y-4">
            <legend className="eyebrow mb-3">{t.groups.who}</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t.name} required maxLength={160} value={c.name} onChange={set('name')} />
              <Select label={t.type} value={c.type} onChange={set('type')}>
                {Object.entries(CLIENT_TYPES).map(([id, x]) => (
                  <option key={id} value={id}>
                    {x.label}
                  </option>
                ))}
              </Select>
              <Field label={t.pan} required={false} maxLength={10} value={c.pan} onChange={set('pan', true)} />
              <Field label={t.gstin} required={false} maxLength={15} value={c.gstin} onChange={set('gstin', true)} />
              <Field label={t.born} required={false} type="date" value={c.born} onChange={set('born')} />
              <Select label={t.gstFrequency} value={c.gstFrequency} onChange={set('gstFrequency')}>
                {Object.entries(GST_FREQUENCY).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={c.audit}
                onChange={(e) => setC({...c, audit: e.target.checked})}
                className="size-4"
              />
              {t.audit}
            </label>
          </fieldset>
          <fieldset className="space-y-4">
            <legend className="eyebrow mb-3">{t.groups.reach}</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t.address} required={false} maxLength={300} value={c.address} onChange={set('address')} />
              <Select label={t.state} value={c.state} onChange={set('state')}>
                <option value="">—</option>
                {STATE_NAMES.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </Select>
              <Field label={t.contact} required={false} maxLength={120} value={c.contact} onChange={set('contact')} />
              <Field
                label={t.mobile}
                required={false}
                inputMode="numeric"
                maxLength={10}
                value={c.mobile}
                onChange={set('mobile')}
              />
              <Field
                label={t.email}
                required={false}
                type="email"
                maxLength={160}
                value={c.email}
                onChange={set('email')}
              />
            </div>
          </fieldset>
        </>
      )}
      <fieldset className="space-y-4">
        <legend className="eyebrow mb-3">{t.groups.work}</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.services}>
          {Object.entries(CLIENT_SERVICES).map(([id, x]) => (
            <button
              key={id}
              type="button"
              aria-pressed={c.services.includes(id)}
              onClick={() => pick(id)}
              className={chip(c.services.includes(id))}
            >
              {x.label}
            </button>
          ))}
        </div>
        <TextArea label={t.notes} required={false} maxLength={1000} rows={3} value={c.notes} onChange={set('notes')} />
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="outline" icon={null}>
          {client ? t.saveEdit : t.save}
        </Button>
        {onCancel && (
          <button type="button" className="text-sm underline underline-offset-4" onClick={onCancel}>
            {t.cancel}
          </button>
        )}
      </div>
      <Note note={note} />
    </form>
  );
}

/** One client's card: who they are, how to reach them, and a link into their books for each service given. */
function ClientCard({c, working, onEdit, onEnd}) {
  const t = copy.clients;
  const facts = [
    CLIENT_TYPES[c.type]?.label,
    c.pan && `PAN ${c.pan}`,
    c.gstin && `GSTIN ${c.gstin}`,
    c.gstin && GST_FREQUENCY[c.gstFrequency],
  ].filter(Boolean);
  const reach = [c.contact, c.mobile, c.email, [c.address, c.state].filter(Boolean).join(', ')].filter(Boolean);
  return (
    <li className={`space-y-4 rounded-[18px] border p-5 ${working ? 'border-ink' : 'border-rule'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="text-base font-medium break-words">{c.name}</p>
          <p className="break-words text-muted">{[t.via[c.via], ...facts].join(' · ')}</p>
          {reach.length > 0 && <p className="mt-1 break-words text-muted">{reach.join(' · ')}</p>}
        </div>
        <Button
          variant={working ? 'accent' : 'outline'}
          icon={null}
          to="/black/dashboard/invoices"
          onClick={() => workOn(c)}
        >
          {t.open}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(c.services ?? []).length === 0 && <span className="text-sm text-muted">{t.noServices}</span>}
        {Object.entries(CLIENT_SERVICES)
          .filter(([id]) => c.services?.includes(id))
          .map(([id, x]) => (
            <Link key={id} to={`/black/dashboard/${x.section}`} onClick={() => workOn(c)} className={chip(false)}>
              {x.label}
            </Link>
          ))}
      </div>
      {c.notes && <p className="text-sm break-words whitespace-pre-line">{c.notes}</p>}
      <div className="flex flex-wrap gap-4 text-sm">
        <button type="button" className="underline underline-offset-4" onClick={onEdit}>
          {t.edit}
        </button>
        <button type="button" className="underline underline-offset-4" onClick={onEnd}>
          {t.end}
        </button>
      </div>
    </li>
  );
}

function ClientList({clients, onDone}) {
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState('');
  const send = useSend(setNote);
  const working = useWorkingOn();
  const s = q.trim().toLowerCase();
  const shown = s
    ? clients.filter((c) => [c.name, c.gstin, c.pan, c.email, c.mobile].some((x) => x?.toLowerCase().includes(s)))
    : clients;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="eyebrow">{copy.clients.count(clients.length)}</p>
        {clients.length > 6 && (
          <div className="w-full max-w-sm">
            <Field
              label={copy.clients.search}
              required={false}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        )}
      </div>
      <ul className="grid gap-4 xl:grid-cols-2">
        {clients.length === 0 && <li className="text-sm text-muted">{copy.clients.none}</li>}
        {shown.map((c) =>
          editing === c._id ? (
            <li key={c._id} className="xl:col-span-2">
              <ClientForm client={c} onCancel={() => setEditing(null)} onDone={() => (setEditing(null), onDone())} />
            </li>
          ) : (
            <ClientCard
              key={c._id}
              c={c}
              working={working?.id === c._id}
              onEdit={() => setEditing(c._id)}
              onEnd={async () => {
                if (!window.confirm(copy.clients.endAsk(c.name))) return;
                if (await send(`/black/pro/clients/${c._id}`, {method: 'DELETE'})) {
                  if (working?.id === c._id) workOn(null);
                  onDone();
                }
              }}
            />
          ),
        )}
      </ul>
      <Note note={note} />
    </section>
  );
}

const monthName = (ym) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', {month: 'short', year: 'numeric', timeZone: 'UTC'});
const dayName = (d) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** Every client's returns due now (late first, filed last), opened in that client's books or marked filed elsewhere. */
function DueTracker() {
  const t = copy.due;
  const r = useApi('/black/pro/overview');
  const navigate = useNavigate();
  const [note, setNote] = useState('');
  if (r.error) return <p className="text-muted">⚠ {r.error.message}</p>;
  if (!r.data) return null;
  const rank = (d) => (d.state === 'filed' ? 2 : d.late ? 0 : 1);
  const rows = r.data
    .flatMap((c) => c.due.map((d) => ({...d, c})))
    .sort((a, b) => rank(a) - rank(b) || a.due.localeCompare(b.due));
  const books = r.data.filter((c) => c.unread || c.loose);
  const elsewhere = async (row) => {
    const ack = window.prompt(t.ackAsk);
    if (ack === null) return;
    setNote('');
    try {
      await api('/black/filings/outside', {
        method: 'POST',
        headers: {'x-black-client': row.c._id},
        body: {kind: row.kind, period: row.period, ...(ack.trim() && {ack: ack.trim()})},
      });
      r.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <section className="space-y-4">
      <p className="eyebrow">{t.title}</p>
      <p className="text-sm text-muted">{t.body}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t.none}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-muted">
                {t.cols.map((h) => (
                  <th key={h} scope="col" className="py-2 pr-3 font-normal">
                    {h}
                  </th>
                ))}
                <th scope="col" className="py-2 font-normal" />
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={`${d.c._id}-${d.kind}`} className="border-b border-rule align-top">
                  <th scope="row" className="py-3 pr-3 text-left font-medium break-words">
                    {d.c.name}
                  </th>
                  <td className="py-3 pr-3">{t.kinds[d.kind]}</td>
                  <td className="py-3 pr-3 tabular-nums">
                    {d.kind === 'itr' ? blackBooks.itr.fy(d.period) : monthName(d.period)}
                  </td>
                  <td className="py-3 pr-3 tabular-nums">
                    {dayName(d.due)}
                    {d.note && <span className="block text-xs text-muted">{d.note}</span>}
                  </td>
                  <td className={`py-3 pr-3 ${d.late ? 'font-medium' : ''}`}>
                    {t.state[d.state]}
                    {d.late && ` · ${t.late}`}
                    {d.ack && <span className="block text-xs break-all text-muted">{d.ack}</span>}
                  </td>
                  <td className="py-3">
                    {d.state !== 'filed' && (
                      <span className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          className="underline underline-offset-4"
                          onClick={() => {
                            workOn(d.c);
                            navigate(`/black/dashboard/${d.kind === 'itr' ? 'itr' : 'gst'}`);
                          }}
                        >
                          {t.file}
                        </button>
                        <button type="button" className="underline underline-offset-4" onClick={() => elsewhere(d)}>
                          {t.elsewhere}
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {books.length > 0 && (
        <ul className="border-t border-rule text-sm">
          {books.map((c) => (
            <li key={c._id} className="flex flex-wrap justify-between gap-3 border-b border-rule py-2">
              <span className="min-w-0 font-medium break-words">{c.name}</span>
              <Link
                to="/black/dashboard/bank"
                onClick={() => workOn(c)}
                className="text-muted underline underline-offset-4"
              >
                {t.books(c.unread, c.loose)}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Note note={note} />
      <p className="text-xs text-muted">{t.checked(dayName(DUE_CHECKED))}</p>
    </section>
  );
}

export function Practice() {
  const r = useApi('/black/pro/me');
  const d = r.data;
  if (r.error) return <p className="text-muted">⚠ {r.error.message}</p>;
  if (!d) return null;
  const pro = d.pro;
  return (
    <div className="space-y-12">
      {pro?.status === 'approved' ? (
        <>
          <section className="space-y-2 rounded-[18px] border border-rule p-5">
            <p className="text-lg font-medium tabular-nums">{copy.clients.code(pro.code)}</p>
            <p className="text-sm text-muted">{copy.clients.codeNote}</p>
          </section>
          <DueTracker key={d.clients.map((c) => c.updatedAt).join()} />
          <ClientList clients={d.clients} onDone={r.reload} />
          <ClientForm onDone={r.reload} />
        </>
      ) : pro?.status === 'requested' ? (
        <p className="rounded-[18px] border border-rule p-5">{copy.apply.status.requested}</p>
      ) : pro?.status === 'paused' ? (
        <p className="rounded-[18px] border border-rule p-5">
          {copy.apply.status.paused}
          {pro.reason && `: ${pro.reason}`}
        </p>
      ) : d.bharatId === false ? (
        <section className="space-y-4 rounded-[18px] border border-rule p-5">
          <p className="font-medium">{copy.bharatId.title}</p>
          <p className="text-sm text-muted">{copy.bharatId.body}</p>
          <Button to="/bharat-id/dashboard" variant="accent">
            {copy.bharatId.get}
          </Button>
        </section>
      ) : (
        <Apply pro={pro} onDone={r.reload} />
      )}
      <Grant givenTo={d.givenTo} onDone={r.reload} />
    </div>
  );
}
