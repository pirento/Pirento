// Giftox → Gift dates: festivals, birthdays and work anniversaries a person saves, each reminded before it comes.
import {useState} from 'react';
import {GIFTOX, OCCASIONS, nextOccurrence} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {chip} from '../../components/ui/chip';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDay} from '../../lib/format';

const copy = giftoxCopy.dates;

export function GiftDates() {
  const list = useApi('/orders/giftox/reminders');
  const [form, setForm] = useState({title: '', kind: OCCASIONS[0], date: '', yearly: true});
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/orders/giftox/reminders', {method: 'POST', body: form});
      setForm({...form, title: '', date: ''});
      list.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = async (id) => {
    try {
      await api(`/orders/giftox/reminders/${id}`, {method: 'DELETE'});
      list.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const rows = (list.data ?? [])
    .map((r) => ({...r, next: nextOccurrence(r)}))
    .sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999'));

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <form onSubmit={save} className="space-y-6 lg:col-span-5">
        <p className="body">{copy.intro(GIFTOX.remindBefore)}</p>
        <Field
          label={copy.name}
          required
          maxLength={80}
          value={form.title}
          onChange={(e) => setForm({...form, title: e.target.value})}
        />
        <fieldset>
          <legend className="text-sm font-medium">{copy.kind}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {OCCASIONS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={form.kind === k}
                onClick={() => setForm({...form, kind: k})}
                className={chip(form.kind === k)}
              >
                {k}
              </button>
            ))}
          </div>
        </fieldset>
        <Field
          label={copy.date}
          type="date"
          required
          value={form.date}
          onChange={(e) => setForm({...form, date: e.target.value})}
        />
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={form.yearly}
            onChange={(e) => setForm({...form, yearly: e.target.checked})}
          />
          {copy.yearly}
        </label>
        {error && (
          <p role="alert" className="text-sm">
            ⚠ {error}
          </p>
        )}
        <Button type="submit" variant="outline" icon={null} disabled={form.title.trim().length < 2 || !form.date}>
          {copy.save}
        </Button>
      </form>
      <div className="min-w-0 lg:col-span-7">
        {list.data && rows.length === 0 && <p className="text-muted">{copy.empty}</p>}
        <ul className="border-t border-rule">
          {rows.map((r) => (
            <li key={r._id} className="flex items-center gap-4 border-b border-rule py-4">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{r.title}</span>
                <span className="block text-sm text-muted">
                  {r.kind}
                  {r.yearly && ` · ${copy.yearly.toLowerCase()}`}
                  {r.next && ` · ${copy.next(formatDay(r.next))}`}
                </span>
              </span>
              <button
                onClick={() => remove(r._id)}
                className="shrink-0 text-sm text-muted underline underline-offset-4 hover:text-ink"
              >
                {copy.remove}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
