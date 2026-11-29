// Find a person by mobile, email or Bharat ID, send them a code, and check the code they read out. Used by shops
// (to join a customer) and by lenders (for P2P udhar).
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {chip} from '../../components/ui/chip';
import {Field} from '../../components/ui/Field';
import {api} from '../../lib/api/client';
import {appDashboards} from '../../data/site';
import {Note} from './parts';

const copy = appDashboards.capital.find;
const BY = [
  {id: 'mobile', label: 'Mobile', type: 'tel', placeholder: '98765 43210'},
  {id: 'bharatId', label: 'Bharat ID', type: 'text', placeholder: '10 digits'},
  {id: 'email', label: 'Email', type: 'email', placeholder: 'name@example.com'},
];

export function FindPerson({base, onVerified}) {
  const [by, setBy] = useState('mobile');
  const [value, setValue] = useState('');
  const [sent, setSent] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const how = BY.find((b) => b.id === by);

  const run = (fn) => async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const send = run(async () => setSent(await api(`${base}/lookup`, {method: 'POST', body: {by, value}})));
  const verify = run(async () => {
    const r = await api(`${base}/verify`, {method: 'POST', body: {checkId: sent.checkId, code}});
    setSent(null);
    setCode('');
    setValue('');
    onVerified(r);
  });

  if (sent) {
    return (
      <form onSubmit={verify} className="max-w-md space-y-4">
        <p className="body">{copy.sent(sent.sentTo)}</p>
        <Field
          label={copy.code}
          inputMode="numeric"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
        <Note error={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="accent" disabled={busy || code.length !== 6}>
            {copy.verify}
          </Button>
          <Button type="button" variant="outline" onClick={() => setSent(null)}>
            {copy.again}
          </Button>
        </div>
      </form>
    );
  }
  return (
    <form onSubmit={send} className="max-w-md space-y-4">
      <div role="radiogroup" aria-label={copy.by} className="flex flex-wrap gap-2">
        {BY.map((b) => (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={by === b.id}
            onClick={() => setBy(b.id)}
            className={chip(by === b.id)}
          >
            {b.label}
          </button>
        ))}
      </div>
      <Field
        label={how.label}
        type={how.type}
        placeholder={how.placeholder}
        required
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Note error={error} />
      <Button type="submit" variant="accent" disabled={busy}>
        {copy.send}
      </Button>
      <p className="text-sm text-muted">{copy.why}</p>
    </form>
  );
}
