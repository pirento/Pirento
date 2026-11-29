// Small pieces every Capital page uses: the five-stage risk meter, the Bharat ID approval (PIN and birth date, or
// Aadhaar OTP for big amounts), money, status tags, and Digio.
import {useEffect, useId, useState} from 'react';
import {RISK_STAGES} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Tag} from '../../components/ui/Tag';
import {inr} from '../../lib/format';
import {api} from '../../lib/api/client';
import {loadDigio, openDigio} from '../identity/digio';

export const money = (paise) => inr((paise ?? 0) / 100);
export const day = (d) =>
  new Date(d).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'});

const STATUS = {
  pending: 'Waiting for you',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
  open: 'To sign',
  signed: 'Signed',
  collecting: 'Collecting from bank',
  paid: 'Paid',
  defaulted: 'Unpaid · default',
  offered: 'Offered',
  active: 'Active',
  requested: 'Under review',
  invited: 'Approved · go live',
  live_review: 'Live review',
  rejected: 'Not approved',
  paused: 'Paused',
  submitted: 'Being checked',
  verified: 'Verified',
  failed: 'Failed',
};
export const StatusTag = ({status}) => (
  <Tag tone={['paid', 'approved', 'verified', 'active'].includes(status) ? 'accent' : 'rule'}>
    {STATUS[status] ?? status}
  </Tag>
);

/** The five risk stages as a row; the person's stage is filled. */
export function StageMeter({stage}) {
  return (
    <div>
      <ol className="grid grid-cols-5 gap-1.5" aria-label={`Risk stage ${stage} of 5`}>
        {RISK_STAGES.map((s) => (
          <li
            key={s.stage}
            aria-current={s.stage === stage ? 'step' : undefined}
            className={`h-2.5 rounded-full ${s.stage === stage ? 'bg-ink' : s.stage < stage ? 'bg-ink/25' : 'bg-rule'}`}
          />
        ))}
      </ol>
      <ol className="mt-2 grid grid-cols-5 gap-1.5 text-[11px] leading-tight text-muted">
        {RISK_STAGES.map((s) => (
          <li key={s.stage} className={s.stage === stage ? 'font-medium text-ink' : ''}>
            {s.stage}. {s.name}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The Bharat ID approval: the 6-digit PIN and the date of birth, and one button. `onSubmit({pin, dob})` may
 * throw, and its message shows here.
 */
export function PinForm({label = 'Approve', onSubmit, busyLabel = 'Checking…'}) {
  const [pin, setPin] = useState('');
  const [dob, setDob] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useId();
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit({pin, dob});
      setPin('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const box = 'rounded-[14px] border border-rule bg-paper px-4 py-2.5 outline-none focus:border-ink';
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="block text-xs text-muted" htmlFor={`${id}-pin`}>
        Bharat ID PIN
        <input
          id={`${id}-pin`}
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          pattern="\d{6}"
          required
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          className={`mt-1 block w-28 tracking-[0.3em] text-ink ${box}`}
        />
      </label>
      <label className="block text-xs text-muted" htmlFor={`${id}-dob`}>
        Date of birth
        <input
          id={`${id}-dob`}
          type="date"
          required
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          className={`mt-1 block text-ink ${box}`}
        />
      </label>
      <Button type="submit" variant="accent" disabled={busy || pin.length !== 6 || !dob}>
        {busy ? busyLabel : label}
      </Button>
      {error && (
        <span role="alert" className="basis-full text-sm">
          ⚠ {error}
        </span>
      )}
    </form>
  );
}

/**
 * Approves one thing with the Bharat ID: above the team's amount with an Aadhaar OTP on Digio (opened for this
 * thing alone), otherwise with the PIN and date of birth. `onSubmit(proof)` sends the approval itself.
 */
export function BharatIdApprove({label, amount, d, kind, id, onSubmit}) {
  const digio = useDigio(d.digio);
  const [error, setError] = useState('');
  // A new phone or browser needs the Aadhaar OTP once, whatever the amount: the server says so.
  const [newDevice, setNewDevice] = useState(false);
  const withPin = async (proof) => {
    try {
      await onSubmit(proof);
    } catch (err) {
      if (err.code !== 'NEEDS_AADHAAR') throw err;
      setNewDevice(true);
      setError(err.message);
    }
  };
  if (amount <= d.settings.aadhaarAbove && !newDevice) return <PinForm label={label} onSubmit={withPin} />;
  const aadhaar = async () => {
    setError('');
    try {
      await digio(() => api('/capital/approvals/aadhaar', {method: 'POST', body: {kind, id}}));
      await onSubmit({});
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <span className="flex flex-wrap items-center gap-3">
      <Button variant="accent" onClick={aadhaar}>
        {label} with Aadhaar OTP
      </Button>
      {error && (
        <span role="alert" className="basis-full text-sm">
          ⚠ {error}
        </span>
      )}
    </span>
  );
}

/** Loads Digio's SDK ahead of the click, and opens a request the server makes on demand. */
export function useDigio(digio) {
  useEffect(() => {
    if (digio?.sdk) loadDigio(digio.sdk).catch(() => {});
  }, [digio?.sdk]);
  return (start) => openDigio({environment: digio.environment, start});
}

/** An error or a note under an action. */
export const Note = ({error, note}) =>
  error || note ? (
    <p role={error ? 'alert' : 'status'} className="text-sm">
      {error ? `⚠ ${error}` : note}
    </p>
  ) : null;
