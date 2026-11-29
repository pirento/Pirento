// The company details a business joins with, grouped as the form asks them (MERCHANT_FIELDS), checked as you type
// with the same rules the capital service uses.
import {useState} from 'react';
import {MERCHANT_FIELDS, merchantProblems} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {capitalBusiness} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {Note} from '../parts';

const copy = capitalBusiness.onboarding;
const GROUPS = [...new Set(MERCHANT_FIELDS.map((f) => f.group))];

/** `pub` sends a request from the public page (no sign-in); otherwise the console's onboarding. */
export function CompanyForm({merchant, onSent, pub = false, submitLabel}) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(MERCHANT_FIELDS.map((f) => [f.id, merchant?.[f.id] ?? ''])),
  );
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState(''); // a field people never see; bots fill it
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const problems = merchantProblems(form);
  const set = (id) => (e) => setForm((f) => ({...f, [id]: e.target.value}));

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    setError('');
    if (Object.keys(problems).length || !consent) return;
    setBusy(true);
    try {
      await api(pub ? '/capital/business/requests' : '/capital/shop/apply', {
        method: 'POST',
        body: pub ? {...form, acceptTerms: true, website_confirm: trap} : {...form, consent: true},
      });
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl space-y-10">
      {GROUPS.map((g) => (
        <fieldset key={g} className="grid gap-4 sm:grid-cols-2">
          <legend className="eyebrow mb-4">{g}</legend>
          {MERCHANT_FIELDS.filter((f) => f.group === g).map((f) => {
            const err = tried ? problems[f.id] : undefined;
            const wide = ['address', 'legalName'].includes(f.id);
            if (f.options) {
              return (
                <label key={f.id} className={`block ${wide ? 'sm:col-span-2' : ''}`}>
                  <span className="text-sm font-medium">
                    {f.label}
                    {f.required && <span className="text-muted"> (required)</span>}
                  </span>
                  <select
                    value={form[f.id]}
                    onChange={set(f.id)}
                    aria-invalid={Boolean(err)}
                    className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base outline-none focus:border-ink"
                  >
                    <option value="">Choose…</option>
                    {f.options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                  {err && (
                    <span role="alert" className="mt-2 block text-sm">
                      ⚠ {err}
                    </span>
                  )}
                </label>
              );
            }
            return (
              <div key={f.id} className={wide ? 'sm:col-span-2' : ''}>
                <Field
                  label={f.label}
                  required={f.required}
                  placeholder={f.hint}
                  maxLength={f.max ?? (f.id === 'gstin' ? 15 : undefined)}
                  type={f.id === 'email' ? 'email' : f.id === 'phone' ? 'tel' : 'text'}
                  value={form[f.id]}
                  onChange={f.upper ? (e) => setForm((x) => ({...x, [f.id]: e.target.value.toUpperCase()})) : set(f.id)}
                  error={err}
                />
              </div>
            );
          })}
        </fieldset>
      ))}
      <input
        type="text"
        name="website_confirm"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={trap}
        onChange={(e) => setTrap(e.target.value)}
        className="hidden"
      />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 size-4"
        />
        <span className="text-sm">{copy.consent}</span>
      </label>
      {tried && !consent && <p className="text-sm">⚠ Tick the box to agree.</p>}
      {tried && Object.keys(problems).length > 0 && (
        <p role="alert" className="text-sm">
          ⚠ Fix the {Object.keys(problems).length} marked field{Object.keys(problems).length === 1 ? '' : 's'}.
        </p>
      )}
      <Note error={error} />
      <Button type="submit" variant="accent" disabled={busy}>
        {submitLabel ?? (merchant ? copy.resend : copy.send)}
      </Button>
    </form>
  );
}
