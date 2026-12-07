// Pirento Pass: a superadmin makes a pass from one Pirento AI plan and one Vault plan, prices it and retires it.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';
import {DataTable} from './DataTable';

const EMPTY = {name: '', price: '', months: '12', aiPlanId: '', vaultPlanId: ''};
const input = 'w-full min-w-0 rounded-full border border-rule bg-paper px-4 py-2 text-sm outline-none focus:border-ink';

const field = (label, el) => (
  <label className="grid gap-1 text-xs text-muted">
    {label}
    {el}
  </label>
);

function PlanPick({label, plans, value, onChange}) {
  return field(
    label,
    <select value={value} onChange={onChange} className={input}>
      <option value="">None</option>
      {plans
        ?.filter((p) => p.active)
        .map((p) => (
          <option key={p._id} value={p._id}>
            {p.name}
          </option>
        ))}
    </select>,
  );
}

export function Passes() {
  const list = useApi('/orders/staff/passes');
  const ai = useApi('/ai/staff/plans');
  const vault = useApi('/vault/staff/plans');
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  const body = (p) => ({
    name: p.name,
    price: Math.round(Number(p.price) * 100),
    months: Number(p.months),
    aiPlanId: p.aiPlanId,
    vaultPlanId: p.vaultPlanId,
    active: p.active ?? true,
  });
  const create = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/orders/staff/passes', {method: 'POST', body: body(f)});
      setF(EMPTY);
      list.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const toggle = async (p) => {
    try {
      await api(`/orders/staff/passes/${p._id}`, {
        method: 'PUT',
        body: body({
          ...p,
          price: p.price / 100,
          aiPlanId: p.ai?.planId ?? '',
          vaultPlanId: p.vault?.planId ?? '',
          active: !p.active,
        }),
      });
      list.reload();
    } catch (err) {
      alert(err.message);
    }
  };
  return (
    <div className="space-y-8">
      <form onSubmit={create} className="rounded-[22px] border border-rule p-6">
        <p className="eyebrow">New pass</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {field('Name', <input required value={f.name} onChange={set('name')} className={input} />)}
          {field(
            'Price (₹, with GST)',
            <input type="number" min="1" required value={f.price} onChange={set('price')} className={input} />,
          )}
          {field(
            'Months',
            <input
              type="number"
              min="1"
              max="24"
              required
              value={f.months}
              onChange={set('months')}
              className={input}
            />,
          )}
          <PlanPick label="Pirento AI plan" plans={ai.data} value={f.aiPlanId} onChange={set('aiPlanId')} />
          <PlanPick label="Pirento Vault plan" plans={vault.data} value={f.vaultPlanId} onChange={set('vaultPlanId')} />
          <div className="flex items-end">
            <Button type="submit" variant="accent" icon={null}>
              Create pass
            </Button>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted">
          The pass gives each plan for its own months, whatever the plan&apos;s usual length. It never renews.
        </p>
        {error && (
          <p role="alert" className="mt-4 text-sm">
            ⚠ {error}
          </p>
        )}
      </form>
      <DataTable
        error={list.error}
        rows={list.data}
        empty="No passes yet."
        columns={[
          {label: 'Pass', cell: (p) => <span className="font-medium">{p.name}</span>},
          {label: 'Price', right: true, cell: (p) => inr(p.price / 100)},
          {label: 'Months', right: true, cell: (p) => p.months},
          {label: 'Pirento AI', cell: (p) => p.ai?.name ?? '—'},
          {label: 'Vault', cell: (p) => p.vault?.name ?? '—'},
          {
            label: 'State',
            cell: (p) => (
              <button onClick={() => toggle(p)} className="underline underline-offset-4">
                {p.active ? 'On sale · retire' : 'Retired · put on sale'}
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
