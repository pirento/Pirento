// Admin → Numbers: how far orders get, revenue by product from invoices (money roles), and each staffer's work and
// ratings, for a chosen window.
import {useState} from 'react';
import {getProduct} from '@pirento/shared';
import {StatsRow} from '../../components/ui/Blocks';
import {Label} from '../../components/ui/Heading';
import {chip} from '../../components/ui/chip';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';
import {DataTable} from './DataTable';

const WINDOWS = [7, 30, 90, 365];
const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');

export function Numbers() {
  const [days, setDays] = useState(30);
  const orders = useApi(`/orders/staff/numbers?days=${days}`);
  const support = useApi(`/support/staff/numbers?days=${days}`);
  const f = orders.data?.funnel;
  const revenue = orders.data?.revenue;
  return (
    <div className="space-y-12">
      <div role="tablist" aria-label="Window" className="flex flex-wrap gap-2">
        {WINDOWS.map((d) => (
          <button key={d} role="tab" aria-selected={days === d} onClick={() => setDays(d)} className={chip(days === d)}>
            {d} days
          </button>
        ))}
      </div>

      <section className="space-y-6">
        <Label n={1}>Orders placed in the window</Label>
        {orders.error && <p className="text-sm">⚠ {orders.error.message}</p>}
        <StatsRow
          stats={[
            {value: String(f?.placed ?? '—'), label: 'placed'},
            {value: f ? `${f.paid} · ${pct(f.paid, f.placed)}` : '—', label: 'paid'},
            {value: f ? `${f.completed} · ${pct(f.completed, f.paid)}` : '—', label: 'completed, of paid'},
            {value: f ? `${f.cancelled} · ${pct(f.cancelled, f.placed)}` : '—', label: 'cancelled'},
          ]}
        />
      </section>

      {revenue && (
        <section className="space-y-6">
          <Label n={2}>Revenue from invoices</Label>
          <p className="text-sm text-muted">
            Invoices issued in the window and not cancelled, wallet sales included. Credit notes:{' '}
            {revenue.credited.count}, {inr(revenue.credited.total / 100)}.
          </p>
          <DataTable
            rows={revenue.byProduct}
            rowKey={(r) => r.product ?? 'none'}
            csvName={`revenue-${days}-days.csv`}
            empty="No invoices in this window."
            columns={[
              {label: 'Product', cell: (r) => getProduct(r.product)?.name ?? r.product ?? '—'},
              {label: 'Invoices', right: true, cell: (r) => r.invoices},
              {label: 'GST', right: true, cell: (r) => inr(r.tax / 100), csv: (r) => r.tax / 100},
              {label: 'Total', right: true, cell: (r) => inr(r.total / 100), csv: (r) => r.total / 100},
            ]}
          />
        </section>
      )}

      <section className="space-y-6">
        <Label n={3}>Orders by staffer</Label>
        <DataTable
          error={orders.error}
          rows={orders.data?.team}
          rowKey={(r) => r.email}
          csvName={`orders-team-${days}-days.csv`}
          empty="No assigned orders in this window."
          columns={[
            {label: 'Staffer', cell: (r) => r.email},
            {label: 'Completed', right: true, cell: (r) => r.completed},
            {label: 'Days to finish', right: true, cell: (r) => r.days ?? '—'},
            {label: 'Finished late', right: true, cell: (r) => r.late ?? 0},
            {label: 'Open now', right: true, cell: (r) => r.open ?? 0},
            {label: 'Overdue now', right: true, cell: (r) => r.overdue ?? 0},
          ]}
        />
      </section>

      <section className="space-y-6">
        <Label n={4}>Tickets by staffer</Label>
        <DataTable
          error={support.error}
          rows={support.data?.team}
          rowKey={(r) => r.email ?? 'none'}
          csvName={`tickets-team-${days}-days.csv`}
          empty="No tickets closed in this window."
          columns={[
            {label: 'Staffer', cell: (r) => r.email ?? 'Not assigned'},
            {label: 'Closed', right: true, cell: (r) => r.closed},
            {label: 'Rated', right: true, cell: (r) => r.rated},
            {label: 'Average stars', right: true, cell: (r) => r.stars ?? '—'},
          ]}
        />
        {support.data?.low.length > 0 && (
          <>
            <p className="eyebrow">Low ratings to read</p>
            <ul className="divide-y divide-rule rounded-[18px] border border-rule">
              {support.data.low.map((t) => (
                <li key={t.ticketNo} className="px-4 py-3 text-sm">
                  #{t.ticketNo} · {t.stars} of 5 · {t.assignee ?? 'not assigned'}
                  {t.comment && <span className="block text-muted">{t.comment}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
