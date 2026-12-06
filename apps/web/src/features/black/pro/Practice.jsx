// Black → Professionals. A person gives their CA or advocate access to their books by the professional's code (and
// takes it back); a CA, advocate or tax professional asks our team to check them, then keeps client accounts and opens
// any client's books to work on them (workOn), charged to their daily bill.
import {useState} from 'react';
import {PRO_KINDS} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {blackPro} from '../../../data/site';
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

const emptyClient = {name: '', pan: '', gstin: '', email: '', mobile: ''};

function ClientForm({onDone}) {
  const [c, setC] = useState(emptyClient);
  const [note, setNote] = useState('');
  const send = useSend(setNote);
  const set = (key, up) => (e) => setC({...c, [key]: up ? e.target.value.toUpperCase() : e.target.value});
  return (
    <form
      className="space-y-4 rounded-[18px] border border-rule p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(Object.entries(c).filter(([, v]) => v));
        if (await send('/black/pro/clients', {method: 'POST', body})) (setC(emptyClient), onDone());
      }}
    >
      <p className="font-medium">{copy.clients.add}</p>
      <p className="text-sm text-muted">{copy.clients.addNote}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={copy.clients.name} required maxLength={160} value={c.name} onChange={set('name')} />
        <Field label={copy.clients.pan} maxLength={10} value={c.pan} onChange={set('pan', true)} />
        <Field label={copy.clients.gstin} maxLength={15} value={c.gstin} onChange={set('gstin', true)} />
        <Field label={copy.clients.email} type="email" maxLength={160} value={c.email} onChange={set('email')} />
        <Field
          label={copy.clients.mobile}
          inputMode="numeric"
          maxLength={10}
          value={c.mobile}
          onChange={set('mobile')}
        />
      </div>
      <Button type="submit" variant="outline" icon={null}>
        {copy.clients.save}
      </Button>
      <Note note={note} />
    </form>
  );
}

function ClientList({clients, onDone}) {
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const send = useSend(setNote);
  const working = useWorkingOn();
  const s = q.trim().toLowerCase();
  const shown = s
    ? clients.filter((c) => [c.name, c.gstin, c.email].some((x) => x?.toLowerCase().includes(s)))
    : clients;
  return (
    <section className="space-y-4">
      {clients.length > 8 && (
        <div className="max-w-sm">
          <Field label={copy.clients.search} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      <ul className="border-t border-rule">
        {clients.length === 0 && <li className="py-3 text-sm text-muted">{copy.clients.none}</li>}
        {shown.map((c) => (
          <li key={c._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
            <span className="min-w-0 text-sm">
              <span className="block font-medium break-words">{c.name}</span>
              <span className="block text-muted break-words">
                {copy.clients.via[c.via]}
                {c.gstin && ` · ${c.gstin}`}
                {!c.gstin && c.pan && ` · PAN ${c.pan}`}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-4">
              <Button
                variant={working?.id === c._id ? 'accent' : 'outline'}
                icon={null}
                to="/black/dashboard/invoices"
                onClick={() => workOn(c)}
              >
                {copy.clients.open}
              </Button>
              <button
                type="button"
                className="text-sm underline underline-offset-4"
                onClick={async () => {
                  if (!window.confirm(copy.clients.endAsk(c.name))) return;
                  if (await send(`/black/pro/clients/${c._id}`, {method: 'DELETE'})) {
                    if (working?.id === c._id) workOn(null);
                    onDone();
                  }
                }}
              >
                {copy.clients.end}
              </button>
            </span>
          </li>
        ))}
      </ul>
      <Note note={note} />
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
      ) : (
        <Apply pro={pro} onDone={r.reload} />
      )}
      <Grant givenTo={d.givenTo} onDone={r.reload} />
    </div>
  );
}
