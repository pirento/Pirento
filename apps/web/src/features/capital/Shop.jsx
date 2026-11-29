// Capital → For shops: ask to join, then find a customer, verify them with the OTP they read out, see their tokenized
// profile and what is safe to give, add udhar for them to approve, and follow entries and monthly settlements.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {FindPerson} from './FindPerson';
import {ProfileView} from './ProfileView';
import {Note, StatusTag, day, money} from './parts';

const copy = appDashboards.capital.shop;
const EMPTY = {shopName: '', category: '', address: '', city: '', gstin: ''};

function Apply({merchant, onDone}) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({...f, [k]: e.target.value}));
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/capital/shop/apply', {method: 'POST', body: form});
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-4 sm:grid-cols-2">
      {merchant?.status === 'rejected' && <p className="body sm:col-span-2">⚠ {copy.rejected(merchant.reason)}</p>}
      <Field label={copy.apply.name} required minLength={2} value={form.shopName} onChange={set('shopName')} />
      <Field label={copy.apply.category} value={form.category} onChange={set('category')} />
      <div className="sm:col-span-2">
        <Field label={copy.apply.address} required minLength={8} value={form.address} onChange={set('address')} />
      </div>
      <Field label={copy.apply.city} value={form.city} onChange={set('city')} />
      <Field label={copy.apply.gstin} value={form.gstin} onChange={set('gstin')} />
      <div className="space-y-3 sm:col-span-2">
        <Note error={error} />
        <Button type="submit" variant="accent">
          {copy.apply.send}
        </Button>
        <p className="text-sm text-muted">{copy.apply.note}</p>
      </div>
    </form>
  );
}

function Customer({c, onAdded}) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const add = async (e) => {
    e.preventDefault();
    setError('');
    setDone('');
    try {
      await api(`/capital/shop/customers/${c.linkId}/entries`, {
        method: 'POST',
        body: {amountRupees: Number(amount), note},
      });
      setDone(copy.added);
      setAmount('');
      setNote('');
      onAdded();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <ProfileView view={c} amountRupees={Number(amount) || 0} />
      <form onSubmit={add} className="space-y-4">
        <Field
          label={copy.amount}
          type="number"
          min="1"
          step="0.01"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <Field label={copy.what} maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} />
        <Note error={error} note={done} />
        <Button type="submit" variant="accent">
          {copy.add}
        </Button>
        <p className="text-sm text-muted">{copy.addNote}</p>
      </form>
    </div>
  );
}

function Console({onChange}) {
  const shop = useApi('/capital/shop');
  const [pick, setPick] = useState(null);
  const s = shop.data;
  if (shop.error) return <p className="body">⚠ {shop.error.message}</p>;
  if (!s) return <p className="body text-muted">Loading…</p>;
  const reload = () => {
    shop.reload();
    onChange();
  };
  const current = pick && s.customers.find((c) => String(c.linkId) === String(pick));
  const cancel = async (id) => {
    await api(`/capital/shop/entries/${id}/cancel`, {method: 'POST'}).catch(() => {});
    shop.reload();
  };
  return (
    <>
      <DashSection n={1} id="find" label={copy.find.label} title={copy.find.title}>
        <FindPerson
          base="/capital/shop"
          onVerified={(r) => {
            setPick(r.linkId);
            shop.reload();
          }}
        />
      </DashSection>
      <DashSection n={2} id="customers" label={copy.customers.label} title={copy.customers.title}>
        {s.customers.length === 0 && <p className="body text-muted">{copy.customers.empty}</p>}
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto">
          {s.customers.map((c) => (
            <button
              key={c.linkId}
              type="button"
              onClick={() => setPick(c.linkId)}
              aria-pressed={String(pick) === String(c.linkId)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm ${String(pick) === String(c.linkId) ? 'border-ink' : 'border-rule'}`}
            >
              {c.name} · {c.mobile}
            </button>
          ))}
        </div>
        {current && <Customer key={current.linkId} c={current} onAdded={reload} />}
      </DashSection>
      <DashSection n={3} id="ledger" label={copy.ledger.label} title={copy.ledger.title}>
        {s.entries.length === 0 && <p className="body text-muted">{copy.ledger.empty}</p>}
        <ul className="border-t border-rule">
          {s.entries.map((e) => (
            <li key={e._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
              <span>
                {e.note || copy.noNote} · <span className="text-muted">{day(e.createdAt)}</span>
              </span>
              <span className="flex items-center gap-3">
                <StatusTag status={e.status} />
                <span className="tabular-nums">{money(e.amount)}</span>
                {e.status === 'pending' && (
                  <Button variant="outline" onClick={() => cancel(e._id)}>
                    {copy.cancel}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </DashSection>
      <DashSection n={4} id="settled" label={copy.settled.label} title={copy.settled.title}>
        {s.bills.length === 0 && <p className="body text-muted">{copy.settled.empty}</p>}
        <ul className="border-t border-rule">
          {s.bills.map((b) => (
            <li key={b._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
              <span>
                #{b.no} · {b.month} · <span className="text-muted">{copy.due(day(b.dueAt))}</span>
              </span>
              <span className="flex items-center gap-3">
                <StatusTag status={b.status} />
                <span className="tabular-nums">{money(b.total)}</span>
                {b.fee > 0 && <span className="text-xs text-muted">{copy.fee(money(b.fee))}</span>}
              </span>
            </li>
          ))}
        </ul>
      </DashSection>
    </>
  );
}

export function Shop({d, reload}) {
  const m = d.merchant;
  if (m?.status === 'approved') return <Console onChange={reload} />;
  if (m && m.status !== 'rejected') {
    return (
      <p className="body flex flex-wrap items-center gap-3">
        <StatusTag status={m.status} /> {m.status === 'paused' ? copy.paused(m.reason) : copy.waiting(m.shopName)}
      </p>
    );
  }
  return (
    <DashSection n={1} id="apply" label={copy.apply.label} title={copy.apply.title}>
      <Apply merchant={m} onDone={reload} />
    </DashSection>
  );
}
