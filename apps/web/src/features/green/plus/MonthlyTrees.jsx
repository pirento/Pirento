// Green → Monthly trees: a drive and a number of trees paid from the wallet each month (the orders service makes one
// order a month, `lib/greenPlus.js` runPlans). The questions are the drive's own checkout questions, gifts aside.
import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {GREEN_GIFT_IDS, GREEN_PLUS, serviceQuestions} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {chip} from '../../../components/ui/chip';
import {greenPlus} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {formatDay, inr} from '../../../lib/format';
import {useServicesFor} from '../../../lib/prices';

const copy = greenPlus.monthly;

export function MonthlyTrees() {
  const plan = useApi('/orders/green/plan');
  const drives = useServicesFor('green').filter((s) => s.price && s.slug !== 'green-donate' && !s.offSale);
  const p = plan.data?.active ? plan.data : null;
  const [form, setForm] = useState({slug: '', trees: 1, intake: {}});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (p) setForm({slug: p.slug, trees: p.trees, intake: p.intake ?? {}});
  }, [p?._id]);
  const slug = form.slug || drives[0]?.slug;
  const drive = drives.find((d) => d.slug === slug);
  const questions = drive ? serviceQuestions(drive).filter((q) => !GREEN_GIFT_IDS.includes(q.id)) : [];
  const max = Math.min(GREEN_PLUS.planMaxTrees, drive?.maxQty ?? 1);
  const run = async (fn) => {
    setError('');
    setBusy(true);
    try {
      await fn();
      plan.reload();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  const save = (e) => {
    e.preventDefault();
    run(() => api('/orders/green/plan', {method: 'POST', body: {...form, slug, trees: Number(form.trees)}}));
  };
  const stop = () => run(() => api('/orders/green/plan', {method: 'DELETE'}));
  const driveName = (s) => drives.find((d) => d.slug === s)?.name.replace(/^Sponsor trees · /, '') ?? s;

  return (
    <div className="space-y-8">
      <p className="body -mt-2">{copy.intro}</p>
      {p && (
        <p role="status" className="rounded-[18px] border border-rule p-5">
          {copy.running(p.trees, driveName(p.slug), formatDay(p.nextAt))}
        </p>
      )}
      {plan.data && !p && <p className="text-muted">{copy.stopped}</p>}
      <form onSubmit={save} className="max-w-2xl space-y-6">
        <fieldset>
          <legend className="text-sm font-medium">{copy.drive}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {drives.map((d) => (
              <button
                key={d.slug}
                type="button"
                aria-pressed={slug === d.slug}
                onClick={() => setForm({...form, slug: d.slug})}
                className={chip(slug === d.slug)}
              >
                {driveName(d.slug)} · {inr(d.price)}
              </button>
            ))}
          </div>
        </fieldset>
        <Field
          label={copy.trees}
          type="number"
          min="1"
          max={max}
          required
          value={form.trees}
          onChange={(e) => setForm({...form, trees: e.target.value})}
        />
        {questions.map((q) => (
          <Field
            key={q.id}
            label={q.label}
            required={!q.optional}
            placeholder={q.placeholder}
            pattern={q.pattern}
            maxLength={q.max}
            value={form.intake[q.id] ?? ''}
            onChange={(e) => setForm({...form, intake: {...form.intake, [q.id]: e.target.value}})}
          />
        ))}
        {drive && (
          <p className="text-sm text-muted">
            {inr(drive.price * Number(form.trees || 0))} a month · {copy.failNote(GREEN_PLUS.planFailures)}{' '}
            <Link to="/green/dashboard/wallet" className="text-ink underline underline-offset-4">
              {copy.wallet}
            </Link>
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm">
            ⚠ {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="accent" icon={null} disabled={busy || !drive}>
            {p ? copy.change : copy.start}
          </Button>
          {p && (
            <Button type="button" variant="outline" icon={null} disabled={busy} onClick={stop}>
              {copy.stop}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
