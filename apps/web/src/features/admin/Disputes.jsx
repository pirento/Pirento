// Admin → Disputes (finance): Razorpay disputes on card and UPI payments, kept from the webhook (orders'
// /staff/disputes), nearest answer date first; the order's record as a PDF to attach in Razorpay, and team notes.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Tag} from '../../components/ui/Tag';
import {chip} from '../../components/ui/chip';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';
import {DeclarationLink} from '../identity/DeclarationLink';

const TABS = [
  {label: 'Open', value: ''},
  {label: 'Won', value: 'won'},
  {label: 'Lost', value: 'lost'},
  {label: 'Closed', value: 'closed'},
];

function DisputeRow({d, onChange}) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const late = d.respondBy && new Date(d.respondBy) - Date.now() < 2 * 86_400_000;
  const add = async () => {
    setError('');
    try {
      await api(`/orders/staff/disputes/${d._id}/notes`, {method: 'POST', body: {body: note}});
      setNote('');
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <details className="border-b border-rule">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 py-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium">
            {inr(d.amount / 100)} · {d.orderNo ? `Order #${d.orderNo}` : d.topupId ? 'Wallet top-up' : 'Not matched'}
          </span>
          <span className="block text-sm text-muted">
            {d.phase} · {d.paymentId}
            {d.respondBy && ` · answer by ${formatDate(d.respondBy)}`}
          </span>
        </span>
        <span className="flex gap-2">
          {late && ['open', 'action_required'].includes(d.status) && <Tag tone="accent">Due soon</Tag>}
          <Tag>{d.status.replace('_', ' ')}</Tag>
        </span>
      </summary>
      <div className="grid gap-8 pb-8 text-sm md:grid-cols-2">
        <div className="space-y-3">
          <p>{d.reason || 'No reason given.'}</p>
          {d.deducted > 0 && <p>Held back by Razorpay: {inr(d.deducted / 100)}</p>}
          <p className="text-muted">
            Answer in Razorpay’s dashboard (Disputes). {d.orderId && 'Attach the order’s record:'}
          </p>
          {d.orderId && (
            <DeclarationLink
              path={`/api/orders/staff/disputes/${d._id}/evidence.pdf`}
              label="Download the order’s record (PDF)"
              file={`dispute-${d._id}.pdf`}
            />
          )}
          <ul className="space-y-1 text-muted">
            {d.events.map((e, i) => (
              <li key={i}>
                {formatDate(e.at)}: {e.event.replace('payment.dispute.', '')}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-3">
          {(d.notes ?? []).map((n, i) => (
            <p key={i}>
              <span className="text-muted">
                {n.by}, {formatDate(n.at)}:
              </span>{' '}
              {n.body}
            </p>
          ))}
          <Field
            label="Team note"
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            error={error}
          />
          <Button variant="outline" icon={null} disabled={!note.trim()} onClick={add}>
            Add note
          </Button>
        </div>
      </div>
    </details>
  );
}

export function Disputes() {
  const [tab, setTab] = useState('');
  const list = useApi(`/orders/staff/disputes${tab ? `?status=${tab}` : ''}`);
  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Filter" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.label}
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setTab(t.value)}
            className={chip(tab === t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {list.error && <p role="alert">⚠ {list.error.message}</p>}
      {list.data?.length === 0 && <p className="body">No disputes here.</p>}
      <div>
        {list.data?.map((d) => (
          <DisputeRow key={d._id} d={d} onChange={list.reload} />
        ))}
      </div>
    </div>
  );
}
