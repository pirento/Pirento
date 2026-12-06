// Filing one return from Pirento Black: the taxpayer's OTP to allow it, submit (paid from the wallet or on a
// professional's daily bill), the verification OTP, then the acknowledgement or ARN. `kind`: itr | gstr1 | gstr3b;
// `period`: the financial year '25-26' or the month '2026-11'. For income tax, `figures()` gives {input, regime} and
// `onPrefill` takes the department's figures. Shows "Expected" while the provider's keys are not set.
import {useState} from 'react';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {chip} from '../../../components/ui/chip';
import {blackBooks} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {Note, Select, rs} from './ui';

const copy = blackBooks.filing;

export function FileReturn({kind, period, gstin, figures, onPrefill}) {
  const itr = kind === 'itr';
  const r = useApi('/black/filings');
  const [form, setForm] = useState(itr ? 'itr' : 'gstr1');
  const [f, setF] = useState({pan: '', dob: '', gstin: gstin ?? '', username: '', signatory: ''});
  const [otp, setOtp] = useState('');
  const [note, setNote] = useState('');
  const k = itr ? 'itr' : form;
  const filing = r.data?.filings.find((x) => x.kind === k && x.period === period && x.status !== 'failed');
  const on = r.data && (itr ? r.data.eri : r.data.gsp);
  const run = async (fn) => {
    setNote('');
    try {
      await fn();
      setOtp('');
      r.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const set = (key, up) => (e) => setF({...f, [key]: up ? e.target.value.toUpperCase() : e.target.value});

  if (!r.data) return null;
  return (
    <section className="space-y-4 rounded-[18px] border border-rule p-5">
      <p className="font-medium">{copy.title2}</p>
      <p className="text-sm text-muted">{itr ? copy.itrBody : copy.gstBody}</p>
      {!itr && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={copy.which}>
          {['gstr1', 'gstr3b'].map((x) => (
            <button
              key={x}
              type="button"
              aria-pressed={form === x}
              onClick={() => setForm(x)}
              className={chip(form === x)}
            >
              {copy.names[x]}
            </button>
          ))}
        </div>
      )}
      {!on ? (
        <p className="text-sm">{copy.off}</p>
      ) : !filing ? (
        <form
          className="grid items-end gap-4 md:grid-cols-2 xl:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              itr
                ? api('/black/filings/itr', {method: 'POST', body: {pan: f.pan, dob: f.dob, fy: period}})
                : api('/black/filings/gst', {
                    method: 'POST',
                    body: {gstin: f.gstin, username: f.username, pan: f.signatory, month: period, form},
                  }),
            );
          }}
        >
          {itr ? (
            <>
              <Field label={copy.pan} required maxLength={10} value={f.pan} onChange={set('pan', true)} />
              <Field label={copy.dob} required type="date" value={f.dob} onChange={set('dob')} />
            </>
          ) : (
            <>
              <Field label={copy.gstin} required maxLength={15} value={f.gstin} onChange={set('gstin', true)} />
              <Field label={copy.username} required maxLength={60} value={f.username} onChange={set('username')} />
              <Field
                label={copy.signatory}
                required
                maxLength={10}
                value={f.signatory}
                onChange={set('signatory', true)}
              />
            </>
          )}
          <div>
            <Button type="submit" variant="outline" icon={null}>
              {copy.start}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm">
            {copy.names[filing.kind]} · {filing.idNo} · {copy.status[filing.status]}
            {filing.reason && filing.status === 'ready' && ` · ⚠ ${filing.reason}`}
          </p>
          {['consent', 'submitted'].includes(filing.status) && (
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => api(`/black/filings/${filing._id}/otp`, {method: 'POST', body: {otp}}));
              }}
            >
              <div className="w-44">
                <Field
                  label={copy.otpFor[filing.status][itr ? 'itr' : 'gst']}
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              <Button type="submit" variant="accent" icon={null}>
                {copy.sendOtp}
              </Button>
              <button
                type="button"
                className="pb-3 text-sm underline underline-offset-4"
                onClick={() =>
                  run(() => api(`/black/filings/${filing._id}/resend`, {method: 'POST', body: {username: f.username}}))
                }
              >
                {copy.resend}
              </button>
            </form>
          )}
          {filing.status === 'ready' && (
            <div className="space-y-3">
              {itr && filing.prefill && Object.keys(filing.prefill).length > 0 && (
                <div className="rounded-[14px] border border-rule p-4 text-sm">
                  <p className="text-muted">{copy.prefill}</p>
                  <ul className="mt-2 space-y-1">
                    {Object.entries(filing.prefill).map(([key, v]) => (
                      <li key={key} className="flex justify-between gap-3">
                        <span>{blackBooks.itr.compute.fields[key] ?? key}</span>
                        <span className="tabular-nums">{rs(v)}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="mt-3 underline underline-offset-4"
                    onClick={() => onPrefill?.(filing.prefill)}
                  >
                    {copy.usePrefill}
                  </button>
                </div>
              )}
              <p className="text-sm text-muted">{copy.submitNote}</p>
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  variant="accent"
                  icon={null}
                  onClick={() =>
                    run(() => api(`/black/filings/${filing._id}/submit`, {method: 'POST', body: itr ? figures() : {}}))
                  }
                >
                  {copy.submit()}
                </Button>
                <button
                  type="button"
                  className="text-sm underline underline-offset-4"
                  onClick={() => run(() => api(`/black/filings/${filing._id}`, {method: 'DELETE'}))}
                >
                  {copy.stop}
                </button>
              </div>
            </div>
          )}
          {filing.status === 'filed' && (
            <p className="font-medium">{copy.filed(`${copy.ack[filing.kind]} ${filing.ack}`)}</p>
          )}
        </div>
      )}
      <Note note={note} />
    </section>
  );
}

/** Marks a return filed outside Pirento (the portal, the team, someone else), so these books count it. */
function MarkOutside({onDone}) {
  const t = copy.outside;
  const [f, setF] = useState({kind: 'gstr1', period: '', ack: ''});
  const [note, setNote] = useState('');
  return (
    <form
      className="space-y-4 rounded-[18px] border border-rule p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setNote('');
        try {
          await api('/black/filings/outside', {
            method: 'POST',
            body: {kind: f.kind, period: f.period.trim(), ...(f.ack.trim() && {ack: f.ack.trim()})},
          });
          setF({...f, period: '', ack: ''});
          onDone();
        } catch (err) {
          setNote(`⚠ ${err.message}`);
        }
      }}
    >
      <p className="font-medium">{t.title}</p>
      <p className="text-sm text-muted">{t.body}</p>
      <div className="grid items-end gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Select label={t.kind} value={f.kind} onChange={(e) => setF({...f, kind: e.target.value})}>
          {Object.entries(copy.names).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Select>
        <Field
          label={t.period(f.kind === 'itr')}
          required
          maxLength={7}
          value={f.period}
          onChange={(e) => setF({...f, period: e.target.value})}
        />
        <Field label={t.ack} maxLength={40} value={f.ack} onChange={(e) => setF({...f, ack: e.target.value})} />
        <div>
          <Button type="submit" variant="outline" icon={null}>
            {t.save}
          </Button>
        </div>
      </div>
      <Note note={note} />
    </form>
  );
}

/** Black → Filings: every return filed from these books, and those marked as filed elsewhere. */
export function Filings() {
  const r = useApi('/black/filings');
  if (r.error) return <p className="text-muted">⚠ {r.error.message}</p>;
  const list = r.data?.filings.filter((f) => f.status !== 'failed') ?? [];
  return (
    <div className="space-y-6">
      <p className="body -mt-2">{copy.intro}</p>
      <ul className="border-t border-rule">
        {r.data && list.length === 0 && <li className="py-3 text-muted">{copy.none}</li>}
        {list.map((f) => (
          <li key={f._id} className="flex flex-wrap justify-between gap-3 border-b border-rule py-3 text-sm">
            <span className="min-w-0">
              <span className="block font-medium">
                {copy.names[f.kind]} · {f.kind === 'itr' ? blackBooks.itr.fy(f.period) : f.period}
              </span>
              <span className="block break-words text-muted">
                {f.outside ? copy.outside.tag : f.idNo} · {copy.status[f.status]}
                {f.form && ` · ${f.form}`}
                {f.summary?.tax != null && ` · tax ${rs(f.summary.tax)}`}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-4">
              {f.ack && (
                <span className="tabular-nums break-all">
                  {copy.ack[f.kind]} {f.ack}
                </span>
              )}
              {f.outside && (
                <button
                  type="button"
                  className="underline underline-offset-4"
                  onClick={() => api(`/black/filings/${f._id}`, {method: 'DELETE'}).then(r.reload, () => {})}
                >
                  {copy.outside.undo}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <MarkOutside onDone={r.reload} />
    </div>
  );
}
