// Capital for Business → Customers: find a customer, verify them with the OTP they read out, see their tokenized
// profile and the stage for the amount, and add udhar for them to approve with their PIN.
import {useState} from 'react';
import {Button} from '../../../components/ui/Button';
import {DashSection} from '../../../components/ui/DashSection';
import {Field} from '../../../components/ui/Field';
import {appDashboards} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {FindPerson} from '../FindPerson';
import {ProfileView} from '../ProfileView';
import {Note} from '../parts';

const copy = appDashboards.capital.shop;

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

export function Customers({data, reload}) {
  const [pick, setPick] = useState(null);
  const current = pick && data.customers.find((c) => String(c.linkId) === String(pick));
  return (
    <>
      <DashSection n={1} id="find" label={copy.find.label} title={copy.find.title}>
        <FindPerson
          base="/capital/shop"
          onVerified={(r) => {
            setPick(r.linkId);
            reload();
          }}
        />
      </DashSection>
      <DashSection n={2} id="customers" label={copy.customers.label} title={copy.customers.title}>
        {data.customers.length === 0 && <p className="body text-muted">{copy.customers.empty}</p>}
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto">
          {data.customers.map((c) => (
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
    </>
  );
}
