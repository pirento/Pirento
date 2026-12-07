// The staff door: the staff ID and password a superadmin issued you, then a code sent to the work email.
import {useState} from 'react';
import {Lock} from 'lucide-react';
import {AuthButton} from './AuthButtons';
import {Field} from '../../components/ui/Field';
import {api} from '../../lib/api/client';
import {PasswordField} from './PasswordField';

export function StaffSignIn({onSignedIn}) {
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(null); // {ticket, to}: the password was right, the code is on its way
  const [code, setCode] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const out = step
        ? await api('/auth/staff/login/code', {method: 'POST', body: {ticket: step.ticket, code: code.trim()}})
        : await api('/auth/staff/login', {method: 'POST', body: {staffId: staffId.trim(), password}});
      if (out.twoStep) {
        setStep(out);
        setBusy(false);
      } else onSignedIn(out);
    } catch (err) {
      setError(err.message);
      if (err.code === 'TICKET_EXPIRED') setStep(null);
      setBusy(false);
    }
  };

  if (step)
    return (
      <form onSubmit={submit} noValidate>
        <span className="inline-flex items-center gap-2 rounded-full border border-rule px-3 py-1 text-xs text-muted">
          <Lock aria-hidden className="size-3.5" /> Step 2 of 2
        </span>
        <h1 className="mt-5 text-[clamp(1.9rem,3vw,2.5rem)] leading-tight">Enter the code</h1>
        <p className="mt-3 mb-8 text-muted">
          We sent a 6-digit code to {step.to}. It works for 10 minutes.
          {step.devCode && ` Test code: ${step.devCode}`}
        </p>
        <Field
          label="Code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          error={error}
        />
        <AuthButton arrow type="submit" className="mt-8" disabled={busy || code.length !== 6}>
          {busy ? 'Please wait' : 'Sign in'}
        </AuthButton>
        <button
          type="button"
          onClick={() => {
            setStep(null);
            setCode('');
            setError('');
          }}
          className="mt-6 text-sm text-muted underline underline-offset-4 hover:text-ink"
        >
          Start again
        </button>
      </form>
    );

  return (
    <form onSubmit={submit} noValidate>
      <span className="inline-flex items-center gap-2 rounded-full border border-rule px-3 py-1 text-xs text-muted">
        <Lock aria-hidden className="size-3.5" /> Restricted · staff only
      </span>
      <h1 className="mt-5 text-[clamp(1.9rem,3vw,2.5rem)] leading-tight">Sign in to the console</h1>
      <p className="mt-3 mb-8 text-muted">Use the staff ID and password a superadmin gave you.</p>
      <div className="space-y-5">
        <Field
          label="Staff ID"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={staffId}
          onChange={(e) => setStaffId(e.target.value)}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
        />
      </div>
      <AuthButton
        arrow
        type="submit"

        className="mt-8"
        disabled={busy || !staffId.trim() || !password}
      >
        {busy ? 'Please wait' : 'Sign in'}
      </AuthButton>
      <details className="mt-6 text-sm text-muted">
        <summary className="cursor-pointer hover:text-ink">Trouble signing in?</summary>
        <p className="mt-2">
          Forgot your password: ask a superadmin to set a new one. Given a staff role but no staff ID yet: sign in with
          your email at the customer sign-in, then open Admin.
        </p>
      </details>
    </form>
  );
}
