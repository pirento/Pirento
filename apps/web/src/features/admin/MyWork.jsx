// My work: everything assigned to the signed-in staffer, orders and tickets, then the sections their role works.
import {Link} from 'react-router-dom';
import {useApi} from '../../lib/api/useApi';
import {useSession} from '../../lib/api/session';
import {StaffOrder} from '../orders/StaffOrder';
import {TicketRow} from '../support/TicketQueue';
import {Label} from '../../components/ui/Heading';
import {ACCESS_OF, sectionsFor} from './adminNav';

export function MyWork() {
  const {user} = useSession();
  const may = (id) => ACCESS_OF(id).includes(user?.role);
  const orders = useApi(may('orders') ? '/orders/staff/queue?mine=1' : null);
  const tickets = useApi(may('tickets') ? '/support/staff/queue?mine=1&status=open' : null);
  const answered = useApi(may('tickets') ? '/support/staff/queue?mine=1&status=answered' : null);
  const empty = (list, what, to) =>
    list.data?.length === 0 && (
      <p className="body py-6">
        No {what} on you.{' '}
        <Link to={to} className="underline underline-offset-4">
          Take one from the queue
        </Link>
        .
      </p>
    );
  let n = 0;
  return (
    <div className="mt-8 space-y-14">
      {may('orders') && (
        <div>
          <Label n={++n}>Orders I am working on</Label>
          <div className="mt-6 border-t border-rule">
            {orders.error && <p className="body py-6">⚠ {orders.error.message}</p>}
            {empty(orders, 'orders', '/admin/orders')}
            {orders.data?.map((o) => (
              <StaffOrder key={o._id} order={o} onChange={orders.reload} />
            ))}
          </div>
        </div>
      )}
      {may('tickets') && (
        <div>
          <Label n={++n}>Tickets waiting on me</Label>
          <div className="mt-6 border-t border-rule">
            {tickets.error && <p className="body py-6">⚠ {tickets.error.message}</p>}
            {empty(tickets, 'tickets', '/admin/tickets')}
            {tickets.data?.map((t) => (
              <TicketRow key={t._id} t={t} />
            ))}
          </div>
          {answered.data?.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer text-sm text-muted">
                Replied, waiting on the customer ({answered.data.length})
              </summary>
              <div className="mt-3 border-t border-rule">
                {answered.data.map((t) => (
                  <TicketRow key={t._id} t={t} />
                ))}
              </div>
            </details>
          )}
        </div>
      )}
      <div>
        <Label n={++n}>Your sections</Label>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {sectionsFor(user?.role)
            .filter((s) => !['overview', 'my-work'].includes(s.id))
            .map((s) => (
              <li key={s.id}>
                <Link
                  to={`/admin/${s.id}`}
                  className="group/sec flex h-full gap-3 rounded-[22px] border border-rule p-5 hover:border-ink"
                >
                  <s.icon aria-hidden className="mt-0.5 size-5 shrink-0" />
                  <span>
                    <span className="font-medium group-hover/sec:underline">{s.label}</span>
                    <span className="mt-1 line-clamp-2 block text-sm text-muted">{s.intro}</span>
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
}
