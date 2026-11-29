// Capital for Business → Ledger (every entry and what the customer said) and Settlements (monthly bills, paid to
// the wallet less Pirento's fee).
import {useState} from 'react';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {DashSection} from '../../../components/ui/DashSection';
import {appDashboards, capitalBusiness} from '../../../data/site';
import {api, authFetch} from '../../../lib/api/client';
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

/** The month's entries and bills as a CSV file, through the signed-in fetch. */
function Report() {
  const [month, setMonth] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7));
  const [error, setError] = useState('');
  const download = async () => {
    setError('');
    const res = await authFetch(`/api/capital/shop/report?month=${month}`);
    if (!res.ok) return setError((await res.json().catch(() => ({}))).error?.message ?? 'Could not make the report');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(await res.blob()),
      download: `capital-${month}.csv`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-48">
        <Field
          label={capitalBusiness.report.month}
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </div>
      <Button variant="outline" icon={null} onClick={download}>
        {capitalBusiness.report.download}
      </Button>
      {error && (
        <p role="alert" className="basis-full text-sm">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

function Remind({bill}) {
  const [note, setNote] = useState('');
  const send = async () => {
    try {
      await api(`/capital/shop/bills/${bill._id}/remind`, {method: 'POST'});
      setNote(capitalBusiness.remind.sent);
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return note ? (
    <span role="status" className="text-xs text-muted">
      {note}
    </span>
  ) : (
    <Button variant="outline" icon={null} onClick={send}>
      {capitalBusiness.remind.button}
    </Button>
  );
}

export function Settlements({data}) {
  return (
    <>
      <DashSection n={1} id="report" label={capitalBusiness.report.label} title={capitalBusiness.report.title}>
        <Report />
      </DashSection>
      <DashSection n={2} id="settled" label={copy.settled.label} title={copy.settled.title}>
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
                {['open', 'signed', 'defaulted'].includes(b.status) && <Remind bill={b} />}
              </span>
            </li>
          ))}
        </ul>
      </DashSection>
    </>
  );
}
