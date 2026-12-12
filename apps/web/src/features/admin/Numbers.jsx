// Admin → Numbers: how far orders get, revenue by product from invoices (money roles), and each staffer's work and
// ratings, for a chosen window.
import {useState} from 'react';
import {getProduct} from '@pirento/shared';
import {StatsRow} from '../../components/ui/Blocks';
import {Label} from '../../components/ui/Heading';
import {chip} from '../../components/ui/chip';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';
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
        {support.data?.firstReply && (
          <StatsRow
            stats={[
              {value: String(support.data.firstReply.opened), label: 'tickets opened'},
              {
                value: `${support.data.firstReply.met} · ${pct(support.data.firstReply.met, support.data.firstReply.met + support.data.firstReply.missed)}`,
                label: 'first answer within target',
              },
              {value: String(support.data.firstReply.late), label: 'still owed, past target'},
              {
                value: support.data.firstReply.hours === null ? '—' : `${support.data.firstReply.hours} h`,
                label: 'average first answer',
              },
            ]}
          />
        )}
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

      {revenue && <Customers />}
    </div>
  );
}

/** Who came back and what they bought together, from the last year of invoices (money roles only). */
function Customers() {
  const {data, error} = useApi('/orders/staff/numbers/customers');
  const longest = Math.max(0, ...(data?.cohorts ?? []).map((c) => c.back.length));
  const name = (slug) => getProduct(slug)?.name ?? slug;
  return (
    <section className="space-y-6">
      <Label n={5}>Customers</Label>
      {error && <p role="alert">⚠ {error.message}</p>}
      {data && (
        <>
          <StatsRow
            stats={[
              {value: String(data.buyers), label: 'buyers in the last year'},
              {value: pct(data.repeat, data.buyers), label: 'bought in more than one month'},
              {value: pct(data.multiProduct, data.buyers), label: 'bought from more than one product'},
            ]}
          />
          <p className="text-sm text-muted">
            Each row is the month people first bought; the columns show what share of them bought again 1, 2 … months
            later. Counted from issued invoices only, once a day
            {data.asOf && <>; last counted {formatDate(data.asOf)}</>}.
          </p>
          <DataTable
            rows={data.cohorts}
            rowKey={(r) => r.month}
            csvName="cohorts.csv"
            empty="No first purchases in the last six months."
            columns={[
              {label: 'First bought', cell: (r) => r.month},
              {label: 'People', right: true, cell: (r) => r.people},
              ...Array.from({length: longest}, (_, i) => ({
                label: `+${i + 1} mo`,
                right: true,
                cell: (r) => (i < r.back.length ? pct(r.back[i], r.people) : ''),
                csv: (r) => (i < r.back.length ? r.back[i] : ''),
              })),
            ]}
          />
          <p className="eyebrow">Bought together</p>
          <DataTable
            rows={data.pairs}
            rowKey={(r) => r.products.join('+')}
            csvName="bought-together.csv"
            empty="No one bought from two products yet."
            columns={[
              {label: 'Products', cell: (r) => r.products.map(name).join(' + ')},
              {label: 'People', right: true, cell: (r) => r.people},
            ]}
          />
        </>
      )}
    </section>
  );
}
