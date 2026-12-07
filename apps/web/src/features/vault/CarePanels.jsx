// Vault pages for looking after it: the calendar of dates kept in records and documents, sharing with family (and
// what family shares with you), Vault plans from the wallet, and security (the emergency kit, the browsers that
// opened the vault, lock everywhere).
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Label} from '../../components/ui/Heading';
import {vaultCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {useApi} from '../../lib/api/useApi';
import {formatDay, inr} from '../../lib/format';
import {shown, useUnlock} from './unlock';

const box = 'rounded-[22px] border border-rule p-6 md:p-8';

function Problem({text}) {
  return text ? (
    <p role="alert" className="mt-3 text-sm">
      ⚠ {text}
    </p>
  ) : null;
}

export function Calendar() {
  const events = useApi('/vault/calendar');
  const c = vaultCopy.calendar;
  return (
    <div className={box} data-reveal>
      {events.data?.length === 0 && <p className="body">{c.empty}</p>}
      <ul>
        {events.data?.map((e) => (
          <li
            key={`${e.recordId ?? e.fileId}-${e.on}-${e.what}`}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4"
          >
            <span className="min-w-0">
              <span className="block text-xs text-muted">{e.what}</span>
              <span className="font-medium break-words">{e.title}</span>
            </span>
            <span className="flex items-center gap-4 text-sm">
              <span className="tabular-nums">{formatDay(e.on)}</span>
              <Link
                to={e.fileId ? '/vault/dashboard/files' : '/vault/dashboard/records'}
                className="underline underline-offset-4"
              >
                {c.open}
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Codes the Verify page checks: Green, Intern, Black and Pirento One certificates.
const VERIFIABLE = /^(PG|PF|PC|PB|PO)-/;

/** From Pirento: certificates and papers from every product, each opening where it lives. */
export function Papers() {
  const list = useApi('/vault/papers');
  const c = vaultCopy.papers;
  const papers = list.data?.papers;
  return (
    <div className={box} data-reveal>
      {list.error && <p role="alert">⚠ {list.error.message}</p>}
      {list.data?.missing > 0 && <p className="mb-4 text-sm text-muted">{c.missing}</p>}
      {papers?.length === 0 && <p className="body">{c.empty}</p>}
      <ul>
        {papers?.map((p) => (
          <li
            key={`${p.link}-${p.number ?? ''}-${p.title}-${p.at}`}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4"
          >
            <span className="min-w-0">
              <span className="block text-xs text-muted">
                {p.kind}
                {p.at && ` · ${formatDay(p.at)}`}
              </span>
              <span className="font-medium break-words">{p.title}</span>
              {p.number && <span className="block text-sm text-muted tabular-nums">{p.number}</span>}
            </span>
            <span className="flex items-center gap-4 text-sm">
              {VERIFIABLE.test(p.number ?? '') && (
                <Link to={`/verify/${p.number}`} className="underline underline-offset-4">
                  {c.check}
                </Link>
              )}
              <Link to={p.link} className="underline underline-offset-4">
                {c.open}
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShareForm({onDone}) {
  const guard = useUnlock();
  const records = useApi('/vault/records');
  const files = useApi('/vault/files');
  const [bharatId, setBharatId] = useState('');
  const [item, setItem] = useState('');
  const [error, setError] = useState('');
  const f = vaultCopy.family;
  const share = async (e) => {
    e.preventDefault();
    const [type, itemId] = item.split(':');
    if (!itemId) return setError(f.item);
    setError('');
    try {
      await guard((headers) => api('/vault/shares', {method: 'POST', headers, body: {bharatId, type, itemId}}));
      setItem('');
      onDone();
    } catch (err) {
      setError(shown(err));
    }
  };
  return (
    <form onSubmit={share} className="grid gap-4 sm:grid-cols-2">
      <Field
        label={f.bharatId}
        required
        inputMode="numeric"
        maxLength={12}
        value={bharatId}
        onChange={(e) => setBharatId(e.target.value.replace(/[^\d ]/g, ''))}
      />
      <label className="block">
        <span className="text-sm font-medium">{f.item}</span>
        <select
          value={item}
          onChange={(e) => setItem(e.target.value)}
          className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3"
        >
          <option value="">—</option>
          {records.data?.map((r) => (
            <option key={r._id} value={`records:${r._id}`}>
              {r.title}
            </option>
          ))}
          {files.data?.files.map((file) => (
            <option key={file._id} value={`files:${file._id}`}>
              {file.label || file.name}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2">
        <Button type="submit" icon={null}>
          {f.share}
        </Button>
        <Problem text={error} />
      </div>
    </form>
  );
}

export function Family() {
  const guard = useUnlock();
  const shares = useApi('/vault/shares');
  const [withMe, setWithMe] = useState(null);
  const [error, setError] = useState('');
  const f = vaultCopy.family;
  const run = async (fn) => {
    setError('');
    try {
      return await guard(fn);
    } catch (err) {
      setError(shown(err));
    }
  };
  const stop = async (id) => {
    if (await run((headers) => api(`/vault/shares/${id}`, {method: 'DELETE', headers}))) shares.reload();
  };
  const show = async () => {
    const out = await run((headers) => api('/vault/shared', {headers}));
    if (out) setWithMe(out);
  };
  const download = (file) =>
    run(async (headers) => {
      // saveFile goes through the signed-in fetch; the unlock rides along as a header.
      await saveFile(`/vault/shared/files/${file._id}`, file.name, {headers});
      return true;
    });
  return (
    <div className="space-y-6">
      <section className={box} data-reveal>
        <Label n={1}>{f.mine}</Label>
        <ul className="mt-4 text-sm">
          {shares.data?.length === 0 && <li className="text-muted">{f.empty}</li>}
          {shares.data?.map((s) => (
            <li key={s._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
              <span>
                <span className="font-medium">{s.title}</span>
                <span className="text-muted"> · {s.viewerName}</span>
              </span>
              <button onClick={() => stop(s._id)} className="text-muted underline">
                {f.stop}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <ShareForm onDone={shares.reload} />
        </div>
      </section>
      <section className={box} data-reveal>
        <Label n={2}>{f.withMe}</Label>
        {!withMe ? (
          <Button variant="outline" icon={null} className="mt-4" onClick={show}>
            {f.show}
          </Button>
        ) : (
          <ul className="mt-4 text-sm">
            {withMe.records.length + withMe.files.length === 0 && <li className="text-muted">{f.empty}</li>}
            {withMe.records.map((r) => (
              <li key={r._id} className="border-b border-rule py-3">
                <p className="font-medium">
                  {r.title} <span className="text-muted">· {f.from(r.from)}</span>
                </p>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {Object.entries(r.fields).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-muted">{k}</dt>
                      <dd className="break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
            {withMe.files.map((file) => (
              <li key={file._id} className="flex items-center justify-between gap-3 border-b border-rule py-3">
                <span>
                  {file.label || file.name} <span className="text-muted">· {f.from(file.from)}</span>
                </span>
                <button onClick={() => download(file)} className="underline">
                  {f.download}
                </button>
              </li>
            ))}
          </ul>
        )}
        <Problem text={error} />
      </section>
    </div>
  );
}

export function Plans() {
  const guard = useUnlock();
  const plans = useApi('/vault/plans');
  const [error, setError] = useState('');
  const p = vaultCopy.plans;
  const d = plans.data;
  const buy = async (id) => {
    setError('');
    try {
      await guard((headers) => api(`/vault/plans/${id}/buy`, {method: 'POST', headers}));
      plans.reload();
    } catch (err) {
      setError(shown(err));
    }
  };
  if (!d) return null;
  const mb = Math.round(d.limits.quotaBytes / 1024 / 1024);
  return (
    <div className="space-y-6">
      <section className={box} data-reveal>
        <Label n={1}>{p.current}</Label>
        <p className="mt-4 text-2xl">{d.limits.plan?.name ?? p.free}</p>
        <p className="mt-2 text-sm text-muted">
          {[
            d.limits.plan && p.until(formatDay(d.limits.plan.until)),
            p.room(mb),
            p.people(d.limits.nominee, d.limits.family),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </section>
      {d.plans.length === 0 && <p className="body">{p.none}</p>}
      <ul className="grid gap-4 md:grid-cols-3">
        {d.plans.map((plan) => (
          <li key={plan._id} className={box} data-reveal>
            <p className="text-2xl">{plan.name}</p>
            <p className="mt-2 text-sm text-muted">{p.months(plan.months)}</p>
            <ul className="mt-4 space-y-1 text-sm">
              <li>{p.room(plan.storageMb)}</li>
              <li>{p.people(plan.nominees, plan.family)}</li>
            </ul>
            <Button variant="accent" className="mt-6" onClick={() => buy(plan._id)}>
              {p.buy(inr(plan.price / 100))}
            </Button>
          </li>
        ))}
      </ul>
      <Problem text={error} />
    </div>
  );
}

export function Security() {
  const guard = useUnlock();
  const devices = useApi('/vault/devices');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const s = vaultCopy.security;
  const run = async (fn, done) => {
    setError('');
    setNote('');
    try {
      await guard(fn);
      if (done) setNote(done);
      devices.reload();
    } catch (err) {
      setError(shown(err));
    }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={box} data-reveal>
        <Label n={1}>{s.kit}</Label>
        <p className="mt-4 text-sm text-muted">{s.kitBody}</p>
        <Button
          variant="accent"
          className="mt-6"
          onClick={() =>
            run((headers) => saveFile('/vault/kit', 'pirento-vault-emergency-kit.pdf', {headers}).then(() => true))
          }
        >
          {s.kitButton}
        </Button>
      </section>
      <section className={box} data-reveal>
        <Label n={2}>{s.devices}</Label>
        <ul className="mt-4 text-sm">
          {devices.data?.map((d) => (
            <li key={d._id} className="flex justify-between gap-3 border-b border-rule py-3">
              <span className="font-mono">#{d.short}</span>
              <span className="text-muted">{s.since(formatDay(d.first))}</span>
            </li>
          ))}
        </ul>
        <Button
          variant="outline"
          icon={null}
          className="mt-6"
          onClick={() => run((headers) => api('/vault/lock-all', {method: 'POST', headers}), s.locked)}
        >
          {s.lock}
        </Button>
        {note && (
          <p role="status" className="mt-3 text-sm">
            {note}
          </p>
        )}
        <Problem text={error} />
      </section>
    </div>
  );
}
