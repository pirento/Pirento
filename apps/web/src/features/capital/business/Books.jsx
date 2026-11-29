// Capital for Business → Ledger (every entry and what the customer said) and Settlements (monthly bills, paid to
// the wallet less Pirento's fee).
import {Button} from '../../../components/ui/Button';
import {DashSection} from '../../../components/ui/DashSection';
import {appDashboards} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {StatusTag, day, money} from '../parts';

const copy = appDashboards.capital.shop;

export function Ledger({data, reload}) {
  const cancel = async (id) => {
    await api(`/capital/shop/entries/${id}/cancel`, {method: 'POST'}).catch(() => {});
    reload();
  };
  return (
    <DashSection n={1} id="ledger" label={copy.ledger.label} title={copy.ledger.title}>
      {data.entries.length === 0 && <p className="body text-muted">{copy.ledger.empty}</p>}
      <ul className="border-t border-rule">
        {data.entries.map((e) => (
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
  );
}

export function Settlements({data}) {
  return (
    <DashSection n={1} id="settled" label={copy.settled.label} title={copy.settled.title}>
      {data.bills.length === 0 && <p className="body text-muted">{copy.settled.empty}</p>}
      <ul className="border-t border-rule">
        {data.bills.map((b) => (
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
  );
}
