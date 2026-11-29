// Capital for Business → Team (owner only): add a manager or a cashier by email, and remove them.
import {useState} from 'react';
import {Button} from '../../../components/ui/Button';
import {DashSection} from '../../../components/ui/DashSection';
import {Field} from '../../../components/ui/Field';
import {capitalBusiness} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {Note, day} from '../parts';

const copy = capitalBusiness.teamPage;

export function Team() {
  const list = useApi('/capital/shop/team');
  const [form, setForm] = useState({email: '', mobile: '', role: 'cashier'});
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const set = (k) => (e) => setForm((f) => ({...f, [k]: e.target.value}));
  const add = async (e) => {
    e.preventDefault();
    setError('');
    setNote('');
    try {
      await api('/capital/shop/team', {
        method: 'POST',
        body: {email: form.email, role: form.role, ...(form.mobile && {mobile: form.mobile})},
      });
      setNote(copy.added);
      setForm({email: '', mobile: '', role: 'cashier'});
      list.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = async (id) => {
    await api(`/capital/shop/team/${id}`, {method: 'DELETE'}).catch((err) => setError(err.message));
    list.reload();
  };
  return (
    <DashSection n={1} id="team" label={copy.label} title={copy.title}>
      {list.error && <p className="body">⚠ {list.error.message}</p>}
      {list.data?.length === 0 && <p className="body text-muted">{copy.empty}</p>}
      <ul className="border-t border-rule">
        {list.data?.map((m) => (
          <li key={m._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4">
            <span>
              <span className="block font-medium">{m.email}</span>
              <span className="text-sm text-muted">
                {m.role} · {day(m.createdAt)}
              </span>
            </span>
            <Button variant="outline" icon={null} onClick={() => remove(m._id)}>
              {copy.remove}
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
        <Field label={copy.email} type="email" required value={form.email} onChange={set('email')} />
        <Field label={copy.mobile} inputMode="numeric" maxLength={10} value={form.mobile} onChange={set('mobile')} />
        <fieldset className="space-y-2 sm:col-span-2">
          <legend className="text-sm font-medium">{copy.role}</legend>
          {Object.entries(copy.roles).map(([id, label]) => (
            <label key={id} className="flex items-start gap-3 text-sm">
              <input
                type="radio"
                name="role"
                value={id}
                checked={form.role === id}
                onChange={set('role')}
                className="mt-1"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="space-y-3 sm:col-span-2">
          <Note error={error} note={note} />
          <Button type="submit" variant="accent">
            {copy.add}
          </Button>
        </div>
      </form>
    </DashSection>
  );
}
