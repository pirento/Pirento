// Capital → P2P udhar: give udhar to someone you know (find them, they read out the OTP, offer an amount and a date,
// no interest), and see what you lent and borrowed.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {FindPerson} from './FindPerson';
import {ProfileView} from './ProfileView';
import {Note, StatusTag, day, money} from './parts';

const copy = appDashboards.capital.p2p;
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

function Offer({found, onDone}) {
  const [form, setForm] = useState({amount: '', dueOn: '', note: ''});
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({...f, [k]: e.target.value}));
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/capital/p2p', {
        method: 'POST',
        body: {checkId: found.checkId, amountRupees: Number(form.amount), dueOn: form.dueOn, note: form.note},
      });
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <ProfileView view={found.profile} amountRupees={Number(form.amount) || 0} />
      <form onSubmit={submit} className="space-y-4">
        <Field
          label={copy.amount}
          type="number"
          min="1"
          step="1"
          required
          value={form.amount}
          onChange={set('amount')}
        />
        <Field label={copy.dueOn} type="date" min={tomorrow()} required value={form.dueOn} onChange={set('dueOn')} />
        <Field label={copy.note} maxLength={140} value={form.note} onChange={set('note')} />
        <Note error={error} />
        <Button type="submit" variant="accent">
          {copy.offer}
        </Button>
        <p className="text-sm text-muted">{copy.terms}</p>
      </form>
    </div>
  );
}

export function P2P({d, reload}) {
  const [found, setFound] = useState(null);
  const [note, setNote] = useState('');
  const cancel = async (id) => {
    await api(`/capital/p2p/${id}/cancel`, {method: 'POST'}).catch(() => {});
    reload();
  };
  return (
    <>
      <DashSection n={1} id="give" label={copy.give.label} title={copy.give.title}>
        <Note note={note} />
        {found ? (
          <Offer
            found={found}
            onDone={() => {
              setFound(null);
              setNote(copy.offered);
              reload();
            }}
          />
        ) : (
          <FindPerson base="/capital/p2p" onVerified={setFound} />
        )}
      </DashSection>
      <DashSection n={2} id="list" label={copy.list.label} title={copy.list.title}>
        {d.loans.length === 0 && <p className="body text-muted">{copy.list.empty}</p>}
        <ul className="border-t border-rule">
          {d.loans.map((l) => (
            <li key={l._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4">
              <span>
                <span className="block font-medium">
                  P2P #{l.no} · {l.mine === 'lent' ? copy.lent : copy.borrowed}
                </span>
                <span className="text-sm text-muted">
                  {copy.repay(day(l.dueAt))}
                  {l.note && ` · ${l.note}`}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <StatusTag status={l.status} />
                <span className="num text-xl">{money(l.amount)}</span>
                {l.mine === 'lent' && l.status === 'offered' && (
                  <Button variant="outline" onClick={() => cancel(l._id)}>
                    {copy.cancel}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </DashSection>
    </>
  );
}
