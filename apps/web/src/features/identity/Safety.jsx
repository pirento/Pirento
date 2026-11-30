// Bharat ID → Safety: freeze the ID at once (a lost phone) and open it again, a new PIN when the old one is
// forgotten, a new mobile (the one linked to Aadhaar), and a download of everything we keep. The PIN, opening and
// mobile steps run an Aadhaar OTP in Digio's window first, then finish here.
import {useEffect, useState} from 'react';
import {pinProblem} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';
import {loadDigio, openDigio} from './digio';

const copy = appDashboards['bharat-id'].safety;

function Note({error, note}) {
  return error || note ? (
    <p role={error ? 'alert' : 'status'} className="mt-3 text-sm">
      {error ? `⚠ ${error}` : note}
    </p>
  ) : null;
}

/** Runs an Aadhaar OTP for `purpose` in Digio's window; resolves with the check id to finish with. */
function useAadhaar() {
  const config = useApi('/identity/digio/config');
  useEffect(() => {
    if (config.data?.on) loadDigio(config.data.sdk).catch(() => {});
  }, [config.data]);
  const on = Boolean(config.data?.on);
  const run = async (purpose, mobile) => {
    let checkId;
    await openDigio({
      environment: config.data.environment,
      start: () =>
        api('/identity/aadhaar-checks', {method: 'POST', body: {purpose, ...(mobile && {mobile})}}).then((r) => {
          checkId = r.checkId;
          return {...r, id: r.requestId};
        }),
    });
    return checkId;
  };
  return {on, run};
}

function Freeze({doc, onChange, aadhaar}) {
  const [error, setError] = useState('');
  const f = copy.freeze;
  const freeze = async () => {
    if (!confirm(f.confirm)) return;
    setError('');
    try {
      onChange(await api('/identity/freeze', {method: 'POST'}));
    } catch (err) {
      setError(err.message);
    }
  };
  const open = async () => {
    setError('');
    try {
      const checkId = await aadhaar.run('unfreeze');
      onChange(await api('/identity/unfreeze', {method: 'POST', body: {checkId}}));
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <>
      <p className="body">{f.body}</p>
      {doc.status === 'frozen' ? (
        <>
          <p className="mt-4 font-medium">{f.frozen(formatDate(doc.frozenAt))}</p>
          {aadhaar.on ? (
            <Button variant="accent" className="mt-4" onClick={open}>
              {f.open}
            </Button>
          ) : (
            <p className="mt-4 text-sm text-muted">{copy.off}</p>
          )}
        </>
      ) : (
        <Button variant="accent" className="mt-6" onClick={freeze}>
          {f.button}
        </Button>
      )}
      <Note error={error} />
    </>
  );
}

function NewPin({aadhaar}) {
  const [checkId, setCheckId] = useState(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const p = copy.pin;
  const start = async () => {
    setError('');
    try {
      setCheckId(await aadhaar.run('pin'));
    } catch (err) {
      setError(err.message);
    }
  };
  const save = async (e) => {
    e.preventDefault();
    const problem = pinProblem(pin);
    if (problem) return setError(problem);
    setError('');
    try {
      await api('/identity/pin/reset', {method: 'POST', body: {checkId, pin}});
      setNote(p.done);
      setCheckId(null);
      setPin('');
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <>
      <p className="body">{p.body}</p>
      {!checkId ? (
        <Button variant="outline" icon={null} className="mt-6" onClick={start} disabled={!aadhaar.on}>
          {p.start}
        </Button>
      ) : (
        <form onSubmit={save} className="mt-6 flex flex-wrap items-end gap-3">
          <div className="w-48">
            <Field
              label={p.new}
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoComplete="new-password"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <Button type="submit" icon={null}>
            {p.save}
          </Button>
        </form>
      )}
      <Note error={error} note={note} />
    </>
  );
}

function NewMobile({onChange, aadhaar}) {
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const m = copy.mobile;
  const go = async (e) => {
    e.preventDefault();
    setError('');
    setNote('');
    try {
      const checkId = await aadhaar.run('mobile', mobile);
      onChange(await api('/identity/mobile', {method: 'POST', body: {checkId}}));
      setNote(m.done);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <>
      <p className="body">{m.body}</p>
      <form onSubmit={go} className="mt-6 flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Field
            label={m.new}
            inputMode="numeric"
            maxLength={10}
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <Button type="submit" icon={null} disabled={!aadhaar.on || mobile.length !== 10}>
          {m.start}
        </Button>
      </form>
      <Note error={error} note={note} />
    </>
  );
}

export function Safety({doc, onChange}) {
  const aadhaar = useAadhaar();
  const [error, setError] = useState('');
  const live = ['approved', 'frozen'].includes(doc?.status);
  if (!live) return null;
  return (
    <>
      <DashSection n={1} id="freeze" label={copy.freeze.label} title={copy.freeze.title}>
        <Freeze doc={doc} onChange={onChange} aadhaar={aadhaar} />
      </DashSection>
      {doc.status === 'approved' && (
        <>
          <DashSection n={2} id="new-pin" label={copy.pin.label} title={copy.pin.title}>
            <NewPin aadhaar={aadhaar} />
          </DashSection>
          <DashSection n={3} id="mobile" label={copy.mobile.label} title={copy.mobile.title}>
            <NewMobile onChange={onChange} aadhaar={aadhaar} />
          </DashSection>
        </>
      )}
      <DashSection n={4} id="export" label={copy.export.label} title={copy.export.title}>
        <p className="body">{copy.export.body}</p>
        <Button
          variant="outline"
          icon={null}
          className="mt-6"
          onClick={() => saveFile('/identity/me/export', 'my-bharat-id.json').catch((err) => setError(err.message))}
        >
          {copy.export.button}
        </Button>
        <Note error={error} />
      </DashSection>
      {!aadhaar.on && <p className="text-sm text-muted">{copy.off}</p>}
    </>
  );
}
