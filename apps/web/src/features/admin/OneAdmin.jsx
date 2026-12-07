// Admin → Partners, Pirento One selling: the settings (TDS, levels, bookings a day), members ranked by last month's
// sales with their clients and flags, and the year's TDS report for the 194H return.
import {useEffect, useState} from 'react';
import {ACCESS} from '@pirento/shared';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {useSession} from '../../lib/api/session';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';
import {DataTable} from './DataTable';

const money = (paise) => inr(paise / 100);
const india = new Date(Date.now() + 330 * 60_000);
const THIS_FY = india.getUTCFullYear() - (india.getUTCMonth() < 3 ? 1 : 0);

function Settings({canEdit}) {
  const settings = useApi('/orders/staff/one/settings');
  const [f, setF] = useState(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (settings.data) {
      const s = settings.data;
      setF({...s, levels: s.levels.map((l) => ({...l, minSales: l.minSales / 100}))});
    }
  }, [settings.data]);
  if (!f) return null;
  const setTds = (k) => (e) =>
    setF({...f, tds: {...f.tds, [k]: e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value)}});
  const setLevel = (i, k) => (e) =>
    setF({
      ...f,
      levels: f.levels.map((l, j) =>
        j === i ? {...l, [k]: k === 'name' ? e.target.value : Number(e.target.value)} : l,
      ),
    });
  const save = async (e) => {
    e.preventDefault();
    setNote('');
    try {
      await api('/orders/staff/one/settings', {
        method: 'PUT',
        body: {tds: f.tds, levels: f.levels, bookingsPerDay: Number(f.bookingsPerDay)},
      });
      setNote('Saved. New rates apply to commissions fixed from now on.');
      settings.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={save} className="space-y-6 rounded-[18px] border border-rule p-6">
      <fieldset disabled={!canEdit} className="space-y-6">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={f.tds.on} onChange={setTds('on')} />
            Keep TDS (194H) from commissions
          </label>
          <div className="w-36">
            <Field
              label="With PAN %"
              type="number"
              min={0}
              max={30}
              step={0.1}
              value={f.tds.pct}
              onChange={setTds('pct')}
            />
          </div>
          <div className="w-36">
            <Field
              label="Without PAN %"
              type="number"
              min={0}
              max={40}
              step={0.1}
              value={f.tds.noPanPct}
              onChange={setTds('noPanPct')}
            />
          </div>
          <div className="w-44">
            <Field
              label="Bookings a member a day"
              type="number"
              min={1}
              max={200}
              value={f.bookingsPerDay}
              onChange={(e) => setF({...f, bookingsPerDay: e.target.value})}
            />
          </div>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Levels: a bonus on every rate from last month's sales</legend>
          <ul className="mt-2 space-y-3">
            {f.levels.map((l, i) => (
              <li key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <Field label="Name" value={l.name} onChange={setLevel(i, 'name')} maxLength={30} />
                <Field
                  label="Sales from ₹"
                  type="number"
                  min={0}
                  value={l.minSales}
                  onChange={setLevel(i, 'minSales')}
                />
                <Field
                  label="Bonus %"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={l.bonusPct}
                  onChange={setLevel(i, 'bonusPct')}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setF({...f, levels: f.levels.filter((_, j) => j !== i)})}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
          {f.levels.length < 5 && (
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              onClick={() => setF({...f, levels: [...f.levels, {name: '', minSales: 0, bonusPct: 0}]})}
            >
              Add a level
            </Button>
          )}
        </fieldset>
        {canEdit && (
          <Button type="submit" variant="accent">
            Save settings
          </Button>
        )}
      </fieldset>
      <p className="text-xs text-muted">
        Check the TDS rates and threshold with your CA. Single level only: members never earn on another member's sales.
      </p>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
    </form>
  );
}

function TdsReport() {
  const [fy, setFy] = useState(THIS_FY);
  const report = useApi(`/orders/staff/one/tds?fy=${fy}`);
  const [error, setError] = useState('');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Financial year"
          value={fy}
          onChange={(e) => setFy(Number(e.target.value))}
          className="rounded-full border border-rule bg-paper px-4 py-2 text-sm"
        >
          {[THIS_FY, THIS_FY - 1, THIS_FY - 2].map((y) => (
            <option key={y} value={y}>
              FY {y}-{String(y + 1).slice(2)}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          onClick={() =>
            saveFile(`/orders/staff/one/tds?fy=${fy}&format=csv`, `pirento-one-tds-${fy}.csv`).catch((err) =>
              setError(err.message),
            )
          }
        >
          Download CSV
        </Button>
        {error && <span className="text-sm">⚠ {error}</span>}
      </div>
      <DataTable
        error={report.error}
        rows={report.data?.rows}
        rowKey={(r) => r.userId}
        empty="No commission paid in this year."
        columns={[
          {label: 'Code', cell: (r) => r.code},
          {label: 'Name on PAN', cell: (r) => r.name || '—'},
          {label: 'PAN', cell: (r) => r.pan || 'Not given'},
          {label: 'Commission', right: true, cell: (r) => money(r.gross)},
          {label: 'TDS', right: true, cell: (r) => money(r.tds)},
        ]}
      />
    </div>
  );
}

export function OneAdmin() {
  const {user} = useSession();
  const finance = ACCESS.partners.includes(user?.role); // the auditor reads these; the server refuses its changes
  const board = useApi('/orders/staff/one/leaderboard');
  const [note, setNote] = useState('');
  // Taking a member off stops new clients, bookings and commission, and their certificate shows as no longer valid.
  const setMember = async (r) => {
    setNote('');
    const reason = r.removed ? '' : window.prompt(`Why is ${r.code} taken off Pirento One? The member sees this.`);
    if (reason === null || (!r.removed && reason.trim().length < 3)) return;
    if (r.removed && !window.confirm(`Put ${r.code} back on Pirento One?`)) return;
    try {
      await api(`/orders/staff/one/members/${r.code}/${r.removed ? 'restore' : 'remove'}`, {
        method: 'POST',
        body: r.removed ? {} : {reason: reason.trim()},
      });
      board.reload();
    } catch (err) {
      setNote(err.message);
    }
  };
  return (
    <div className="space-y-10">
      <h2 className="text-2xl">Pirento One selling</h2>
      <Settings canEdit={finance} />
      <h3 className="text-xl">Leaderboard{board.data ? `, ${board.data.month}` : ''}</h3>
      <p className="body">
        Same browser: clients linked from the browser the member joined on. Look before paying a flagged member.
      </p>
      <DataTable
        error={board.error}
        rows={board.data?.rows}
        rowKey={(r) => r.code}
        empty="No members yet."
        columns={[
          {
            label: 'Code',
            cell: (r) => (
              <Link to={`/admin/users/${r.userId}`} className="font-medium hover:underline">
                {r.code}
              </Link>
            ),
          },
          {label: 'Plan', cell: (r) => r.plan ?? 'Free'},
          {label: 'Level', cell: (r) => r.level ?? '—'},
          {label: 'Clients', right: true, cell: (r) => r.clients},
          {label: 'Same browser', right: true, cell: (r) => (r.sameDevice ? `⚠ ${r.sameDevice}` : '—')},
          {label: 'Last month', right: true, cell: (r) => money(r.lastMonthSales)},
          {label: 'Sales paid', right: true, cell: (r) => money(r.salePaid)},
          {label: 'Held', right: true, cell: (r) => (r.saleHeld ? money(r.saleHeld) : '—')},
          {label: 'Quizzes', right: true, cell: (r) => r.trained},
          {label: 'PAN', cell: (r) => (r.pan ? 'Yes' : 'No')},
          {
            label: 'Status',
            csv: (r) => (r.removed ? `Taken off: ${r.removed.reason}` : 'Active'),
            cell: (r) => (
              <span className="flex items-center justify-end gap-3 whitespace-nowrap">
                <span title={r.removed?.reason}>{r.removed ? 'Taken off' : 'Active'}</span>
                {finance && (
                  <button onClick={() => setMember(r)} className="text-sm underline">
                    {r.removed ? 'Restore' : 'Remove'}
                  </button>
                )}
              </span>
            ),
          },
        ]}
      />
      {note && (
        <p role="alert" className="text-sm">
          ⚠ {note}
        </p>
      )}
      {finance && (
        <>
          <h3 className="text-xl">TDS report</h3>
          <TdsReport />
        </>
      )}
    </div>
  );
}
