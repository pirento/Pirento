// Black → Bank and bills: upload a sales copy, a purchase bill or a bank statement; Pirento AI reads it (a bank's
// CSV is read in the service) and the person checks the figures. Statement lines are matched to invoices and bills,
// by amount for all at once or one by one.
import {useState} from 'react';
import {REGISTER_SOURCES, UPLOAD_KINDS, headsFor} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {chip} from '../../../components/ui/chip';
import {blackBooks} from '../../../data/site';
import {api, authFetch} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {formatDay} from '../../../lib/format';
import {Note, Select, rs, toPaise} from './ui';

const copy = blackBooks.bank;
const MONEY = ['taxable', 'cgst', 'sgst', 'igst', 'total'];

const asBase64 = (file) =>
  new Promise((resolve, reject) => {
    if (file.size > 5 * 1024 * 1024) return resolve(null);
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

function UploadForm({clients, onDone}) {
  const [kind, setKind] = useState('statement');
  const [clientId, setClientId] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const send = async (e) => {
    e.preventDefault();
    if (!file) return;
    setNote('');
    const data = await asBase64(file);
    if (!data) return setNote('⚠ Up to 5 MB');
    setBusy(true);
    try {
      const type = /\.csv$/i.test(file.name) ? 'text/csv' : file.type;
      const u = await api('/black/books/uploads', {
        method: 'POST',
        body: {kind, name: file.name, type, data, clientId: kind === 'sale' && clientId ? clientId : undefined},
      });
      setNote(u.status === 'failed' ? `⚠ ${u.reason}` : `${file.name}: ${copy.status.read}`);
      setFile(null);
      e.target.reset();
      onDone();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Select label={copy.kind} value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(UPLOAD_KINDS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Select>
        {kind === 'sale' && (
          <Select label={copy.forClient} value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">—</option>
            {clients.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        <Field
          label={copy.file}
          type="file"
          required
          accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,application/pdf,image/*,text/csv"
          onChange={(e) => setFile(e.target.files[0] ?? null)}
        />
      </div>
      <Note note={note} />
      <Button type="submit" icon={null} disabled={busy}>
        {busy ? copy.reading : copy.upload}
      </Button>
    </form>
  );
}

/** A sales or purchase register exported from billing software, read in the browser and sent as text. */
function ImportRegister({onDone}) {
  const [kind, setKind] = useState('sale');
  const [source, setSource] = useState('tally');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    const file = e.target.elements.register.files[0];
    if (!file) return;
    if (file.size > 2_000_000) return setNote(`⚠ ${copy.imports.tooBig}`);
    setNote('');
    setBusy(true);
    try {
      const out = await api('/black/books/import', {method: 'POST', body: {kind, source, csv: await file.text()}});
      setNote(copy.imports.done(out.added, out.skipped));
      e.target.reset();
      onDone();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send} className="space-y-4 rounded-[22px] border border-rule p-6">
      <p className="eyebrow">{copy.imports.title}</p>
      <p className="text-sm text-muted">{copy.imports.intro}</p>
      <div className="grid gap-4 md:grid-cols-3">
        <Select label={copy.imports.source} value={source} onChange={(e) => setSource(e.target.value)}>
          {Object.entries(REGISTER_SOURCES).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Select>
        <Select label={copy.imports.kind} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="sale">{copy.imports.sales}</option>
          <option value="purchase">{copy.imports.purchases}</option>
        </Select>
        <Field label={copy.imports.file} name="register" type="file" required accept=".csv,text/csv" />
      </div>
      <p className="text-xs text-muted">{copy.imports.how[source]}</p>
      <Note note={note} />
      <Button type="submit" variant="outline" icon={null} disabled={busy}>
        {busy ? copy.reading : copy.imports.button}
      </Button>
    </form>
  );
}

function BillCheck({upload, clients, onSaved}) {
  const b = upload.bill ?? {};
  const [f, setF] = useState({
    party: b.party ?? '',
    gstin: b.gstin ?? '',
    number: b.number ?? '',
    date: b.date ?? '',
    ...Object.fromEntries(MONEY.map((k) => [k, b[k] != null ? String(b[k] / 100) : ''])),
    clientId: upload.clientId ?? '',
  });
  const [note, setNote] = useState('');
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  const save = async (e) => {
    e.preventDefault();
    setNote('');
    try {
      const bill = {
        party: f.party || undefined,
        gstin: f.gstin || undefined,
        number: f.number || undefined,
        date: f.date || undefined,
        ...Object.fromEntries(MONEY.map((k) => [k, toPaise(f[k])])),
      };
      await api(`/black/books/uploads/${upload._id}`, {
        method: 'PUT',
        body: {bill, ...(upload.kind === 'sale' && {clientId: f.clientId || null})},
      });
      setNote('Saved');
      onSaved();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={save} className="mt-4 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {['party', 'gstin', 'number'].map((k) => (
          <Field key={k} label={copy.bill[k]} maxLength={160} value={f[k]} onChange={set(k)} />
        ))}
        <Field label={copy.bill.date} type="date" value={f.date} onChange={set('date')} />
        {MONEY.map((k) => (
          <Field key={k} label={copy.bill[k]} type="number" min="0" step="0.01" value={f[k]} onChange={set(k)} />
        ))}
        {upload.kind === 'sale' && (
          <Select label={copy.forClient} value={f.clientId} onChange={set('clientId')}>
            <option value="">—</option>
            {clients.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
      </div>
      <Note note={note} />
      <Button type="submit" variant="outline" icon={null}>
        {copy.save}
      </Button>
    </form>
  );
}

function Files({uploads, clients, onChange}) {
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const act = async (fn) => {
    setNote('');
    try {
      await fn();
      onChange();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const download = async (u) => {
    const res = await authFetch(`/api/black/books/uploads/${u._id}/file`);
    if (!res.ok) return;
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement('a'), {href: url, download: u.name}).click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="space-y-4">
      <p className="eyebrow">{copy.list}</p>
      <Note note={note} />
      <ul className="border-t border-rule">
        {uploads.length === 0 && <li className="py-4 text-muted">{copy.empty}</li>}
        {uploads.map((u) => (
          <li key={u._id} className="border-b border-rule py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block break-all font-medium">{u.name}</span>
                <span className="block text-muted">
                  {UPLOAD_KINDS[u.kind]} · {copy.status[u.status]}
                  {u.status === 'failed' && u.reason && ` · ${u.reason}`}
                  {u.kind === 'statement' && u.lines != null && ` · ${u.matched}/${u.lines} matched`}
                  {u.kind !== 'statement' && u.bill?.total != null && ` · ${u.bill.party ?? ''} ${rs(u.bill.total)}`}
                </span>
              </span>
              <span className="flex flex-wrap gap-4">
                {u.kind !== 'statement' && (
                  <button
                    onClick={() => setOpen(open === u._id ? null : u._id)}
                    className="underline underline-offset-4"
                  >
                    {copy.check}
                  </button>
                )}
                {u.status === 'failed' && (
                  <button
                    onClick={() => act(() => api(`/black/books/uploads/${u._id}/read`, {method: 'POST'}))}
                    className="underline underline-offset-4"
                  >
                    {copy.readAgain}
                  </button>
                )}
                {!u.source && (
                  <button
                    onClick={() => download(u)}
                    className="text-muted underline underline-offset-4 hover:text-ink"
                  >
                    {copy.download}
                  </button>
                )}
                <button
                  onClick={() => act(() => api(`/black/books/uploads/${u._id}`, {method: 'DELETE'}))}
                  className="text-muted underline underline-offset-4 hover:text-ink"
                >
                  {copy.remove}
                </button>
              </span>
            </div>
            {open === u._id && <BillCheck upload={u} clients={clients} onSaved={onChange} />}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">{copy.caveat}</p>
    </section>
  );
}

function Lines({onChange}) {
  const [onlyOpen, setOnlyOpen] = useState(true);
  const {data, reload} = useApi(`/black/books/txns${onlyOpen ? '?open=1' : ''}`);
  const [note, setNote] = useState('');
  const act = async (fn, done) => {
    setNote('');
    try {
      const out = await fn();
      if (done) setNote(done(out));
      reload();
      onChange();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const label = (id) => {
    const i = data?.items.find((x) => x.id === id);
    return i ? `${i.number ?? 'Bill'} · ${i.party ?? ''}` : '';
  };
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">{copy.lines}</p>
        <div className="flex flex-wrap gap-2">
          <button aria-pressed={onlyOpen} onClick={() => setOnlyOpen(!onlyOpen)} className={chip(onlyOpen)}>
            {copy.onlyOpen}
          </button>
          <button
            onClick={() =>
              act(
                () => api('/black/books/match/auto', {method: 'POST'}),
                (o) => copy.autoDone(o.matched),
              )
            }
            className={chip(false)}
          >
            {copy.auto}
          </button>
        </div>
      </div>
      <p className="text-sm text-muted">{copy.headNote}</p>
      <Note note={note} />
      <ul className="border-t border-rule">
        {data?.txns.length === 0 && <li className="py-4 text-muted">{copy.noLines}</li>}
        {data?.txns.map((t) => {
          const side = t.amount > 0 ? 'in' : 'out';
          const fits = data.items.filter((i) => i.side === side && i.open >= Math.abs(t.amount));
          return (
            <li
              key={t._id}
              className="grid gap-2 border-b border-rule py-3 text-sm md:grid-cols-[1fr_auto_16rem] md:items-center"
            >
              <span className="min-w-0">
                <span className="block break-words">{t.narration}</span>
                <span className="block text-muted">
                  {formatDay(t.date)}
                  {t.ref && ` · ${t.ref}`}
                </span>
              </span>
              <span className="tabular-nums md:text-right">
                {t.amount > 0 ? '+' : '−'} {rs(Math.abs(t.amount))}
              </span>
              {t.match ? (
                <span className="flex items-center justify-between gap-3 md:justify-end">
                  <span className="truncate text-muted">{label(t.match.id)}</span>
                  <button
                    onClick={() => act(() => api('/black/books/unmatch', {method: 'POST', body: {txnId: t._id}}))}
                    className="shrink-0 underline underline-offset-4"
                  >
                    {copy.unmatch}
                  </button>
                </span>
              ) : (
                <span className="grid gap-2">
                  <select
                    aria-label={`${copy.matchTo} ${t.narration}`}
                    value=""
                    onChange={(e) =>
                      e.target.value &&
                      act(() =>
                        api('/black/books/match', {method: 'POST', body: {txnId: t._id, itemId: e.target.value}}),
                      )
                    }
                    className="w-full rounded-[14px] border border-rule bg-paper px-3 py-2"
                  >
                    <option value="">{copy.matchTo}</option>
                    {fits.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.number ?? 'Bill'} · {i.party ?? ''} · {rs(i.open)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`${copy.headOf} ${t.narration}`}
                    value={t.head ?? ''}
                    onChange={(e) =>
                      act(() =>
                        api(`/black/books/txns/${t._id}/head`, {method: 'POST', body: {head: e.target.value || null}}),
                      )
                    }
                    className="w-full rounded-[14px] border border-rule bg-paper px-3 py-2"
                  >
                    <option value="">{copy.headOf}</option>
                    {headsFor(t.amount).map(([id, h]) => (
                      <option key={id} value={id}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BankFiles() {
  const uploads = useApi('/black/books/uploads');
  const clients = useApi('/black/books/clients');
  const [tick, setTick] = useState(0);
  const changed = () => {
    uploads.reload();
    setTick(tick + 1);
  };
  return (
    <div className="space-y-14">
      <p className="body -mt-2">{copy.intro}</p>
      <UploadForm clients={clients.data ?? []} onDone={changed} />
      <ImportRegister onDone={changed} />
      <Files uploads={uploads.data ?? []} clients={clients.data ?? []} onChange={changed} />
      <Lines key={tick} onChange={uploads.reload} />
    </div>
  );
}
