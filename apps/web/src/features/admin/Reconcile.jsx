// Admin → Reconcile (finance): each India day's captured Razorpay payments matched to orders and wallet top-ups
// (orders' /staff/recon); the ones that did not match wait here until someone resolves them with a note.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Label} from '../../components/ui/Heading';
import {Tag} from '../../components/ui/Tag';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';
import {DataTable} from './DataTable';

const KIND = {
  unknown: 'Razorpay has it, we do not',
  amount: 'Amounts differ',
  missing: 'We have it, Razorpay does not',
};
const money = (p) => (p == null ? '—' : inr(p / 100));
const yesterday = () => new Date(Date.now() + 330 * 60_000 - 86_400_000).toISOString().slice(0, 10);

function Resolve({item, onDone}) {
  const [note, setNote] = useState(null);
  const [error, setError] = useState('');
  if (note === null)
    return (
      <button type="button" className="underline underline-offset-4" onClick={() => setNote('')}>
        Resolve
      </button>
    );
  const save = async (e) => {
    e.preventDefault();
    try {
      await api(`/orders/staff/recon/items/${item._id}/resolve`, {method: 'POST', body: {note}});
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} className="flex flex-wrap items-center gap-2">
      <input
        aria-label="What was found"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        minLength={3}
        maxLength={500}
        required
        className="rounded-full border border-rule bg-paper px-3 py-1"
      />
      <button type="submit" className="underline underline-offset-4">
        Save
      </button>
      {error && <span className="text-xs">⚠ {error}</span>}
    </form>
  );
}

export function Reconcile() {
  const data = useApi('/orders/staff/recon');
  const [day, setDay] = useState(yesterday());
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await api('/orders/staff/recon/run', {method: 'POST', body: {day}});
      setMsg(`${day}: ${r.matched.count} of ${r.razorpay.count} matched, ${r.problems} not.`);
      data.reload();
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };
  const d = data.data;
  return (
    <div className="space-y-12">
      {d && !d.on && <p className="body">Card and UPI payments are not switched on, so there is nothing to match.</p>}
      <section className="space-y-4">
        <Label n={1}>Not matched</Label>
        <DataTable
          error={data.error}
          rows={d?.open}
          empty="Everything matched."
          csvName="not-reconciled.csv"
          columns={[
            {label: 'Day', cell: (i) => i.day},
            {label: 'What', cell: (i) => <Tag tone="accent">{KIND[i.kind]}</Tag>, csv: (i) => KIND[i.kind]},
            {label: 'Payment', cell: (i) => i.paymentId},
            {label: 'Ours', cell: (i) => (i.orderNo ? `Order #${i.orderNo}` : i.topupId ? 'Wallet top-up' : '—')},
            {label: 'Razorpay', right: true, cell: (i) => money(i.amount)},
            {label: 'Our amount', right: true, cell: (i) => money(i.ours)},
            {label: '', cell: (i) => <Resolve item={i} onDone={data.reload} />, csv: () => ''},
          ]}
        />
      </section>
      <section className="space-y-4">
        <Label n={2}>Days</Label>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Day (India)
            <input
              type="date"
              value={day}
              max={yesterday()}
              onChange={(e) => setDay(e.target.value)}
              className="mt-2 block rounded-full border border-rule bg-paper px-4 py-2"
            />
          </label>
          <Button icon={null} disabled={busy || !d?.on} onClick={run}>
            Reconcile this day
          </Button>
          {msg && (
            <p role="status" className="text-sm">
              {msg}
            </p>
          )}
        </div>
        <DataTable
          error={data.error}
          rows={d?.runs}
          rowKey={(r) => r._id}
          empty="No day reconciled yet. The first runs after 03:00 India time."
          columns={[
            {label: 'Day', cell: (r) => r._id},
            {label: 'State', cell: (r) => (r.status === 'failed' ? <Tag tone="accent">Failed</Tag> : r.status)},
            {
              label: 'At Razorpay',
              right: true,
              cell: (r) => (r.razorpay ? `${r.razorpay.count} · ${money(r.razorpay.amount)}` : '—'),
            },
            {
              label: 'Matched',
              right: true,
              cell: (r) => (r.matched ? `${r.matched.count} · ${money(r.matched.amount)}` : '—'),
            },
            {label: 'Not matched', right: true, cell: (r) => r.problems ?? '—'},
            {label: 'By', cell: (r) => r.by || 'daily job'},
          ]}
        />
      </section>
    </div>
  );
}
