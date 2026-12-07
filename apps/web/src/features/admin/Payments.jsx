// Payments: the wallet ledger across every account, and large adjustments waiting for a second person.
import {useState} from 'react';
import {READ_ONLY_ROLES} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {api} from '../../lib/api/client';
import {useSession} from '../../lib/api/session';
import {Link} from 'react-router-dom';
import {StatsRow} from '../../components/ui/Blocks';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';
import {DataTable} from './DataTable';
import {chip} from '../../components/ui/chip';

const TYPES = [
  {label: 'All', value: ''},
  {label: 'Money in', value: 'credit'},
  {label: 'Money out', value: 'debit'},
];

export function Payments() {
  const [type, setType] = useState('');
  const ledger = useApi(`/wallet/staff/transactions${type ? `?type=${type}` : ''}`);
  const d = ledger.data;
  // Older pages are added under the first one; changing the filter starts again.
  const [older, setOlder] = useState({type, rows: [], more: true});
  const shown = older.type === type ? older : {type, rows: [], more: true};
  const rows = d && [...d.transactions, ...shown.rows];
  const loadOlder = async () => {
    const last = rows.at(-1)._id;
    const page = await api(`/wallet/staff/transactions?${type ? `type=${type}&` : ''}before=${last}`);
    setOlder({type, rows: [...shown.rows, ...page.transactions], more: page.transactions.length === 200});
  };
  return (
    <div className="space-y-8">
      <Approvals onDone={ledger.reload} />
      <StatsRow
        stats={[
          {value: d ? inr(d.held / 100) : '—', label: 'held in wallets'},
          {value: String(d?.wallets ?? '—'), label: 'wallets'},
        ]}
      />
      <div role="tablist" aria-label="Filter" className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <button
            key={t.label}
            role="tab"
            aria-selected={type === t.value}
            onClick={() => setType(t.value)}
            className={chip(type === t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <DataTable
        error={ledger.error}
        rows={rows}
        csvName={`wallet-ledger${type ? `-${type}` : ''}.csv`}
        empty="No wallet movements yet."
        columns={[
          {label: 'When', cell: (t) => formatDate(t.createdAt), csv: (t) => new Date(t.createdAt).toISOString()},
          {
            label: 'Account',
            csv: (t) => t.userId,
            cell: (t) => (
              <Link to={`/admin/users/${t.userId}`} className="hover:underline">
                Open account
              </Link>
            ),
          },
          {label: 'Note', cell: (t) => t.note},
          {label: 'Amount', right: true, cell: (t) => `${t.type === 'debit' ? '−' : '+'}${inr(t.amount / 100)}`},
          {label: 'Balance after', right: true, cell: (t) => inr(t.balanceAfter / 100)},
        ]}
      />
      {d?.transactions.length === 200 && shown.more && (
        <Button variant="outline" icon={null} onClick={() => loadOlder().catch(() => {})}>
          Older
        </Button>
      )}
    </div>
  );
}

/** Adjustments above the solo limit: anyone in finance but the person who asked approves or turns them down. */
function Approvals({onDone}) {
  const list = useApi('/wallet/staff/adjustments?status=pending');
  const {user} = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const items = list.data?.items ?? [];
  if (!items.length) return null;
  const decide = async (id, decision) => {
    setBusy(true);
    setError('');
    try {
      await api(`/wallet/staff/adjustments/${id}`, {method: 'PATCH', body: {decision}});
      list.reload();
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const canDecide = !READ_ONLY_ROLES.includes(user?.role);
  return (
    <section aria-labelledby="approvals" className="space-y-4">
      <h2 id="approvals" className="text-lg font-medium">
        Waiting for a second person
      </h2>
      <p className="text-sm text-muted">
        Adjustments over ₹{list.data.limit.toLocaleString('en-IN')} move money only once someone else approves them.
      </p>
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
      <DataTable
        rows={items}
        rowKey={(a) => a.id}
        columns={[
          {label: 'Asked', cell: (a) => `${formatDate(a.createdAt)} · ${a.by}`},
          {
            label: 'Account',
            cell: (a) => (
              <Link to={`/admin/users/${a.userId}`} className="hover:underline">
                Open account
              </Link>
            ),
          },
          {label: 'Reason', cell: (a) => a.reason},
          {label: 'Amount', right: true, cell: (a) => `${a.type === 'debit' ? '−' : '+'}${inr(a.amount / 100)}`},
          {
            label: '',
            right: true,
            cell: (a) =>
              canDecide && a.byId !== user?._id ? (
                <span className="flex justify-end gap-2">
                  <Button icon={null} disabled={busy} onClick={() => decide(a.id, 'approve')}>
                    Approve
                  </Button>
                  <Button variant="outline" icon={null} disabled={busy} onClick={() => decide(a.id, 'reject')}>
                    Turn down
                  </Button>
                </span>
              ) : (
                <span className="text-sm text-muted">{a.byId === user?._id ? 'Yours: someone else decides' : '—'}</span>
              ),
          },
        ]}
      />
    </section>
  );
}
