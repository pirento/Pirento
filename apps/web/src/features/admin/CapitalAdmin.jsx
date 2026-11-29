// Admin → Pirento Capital: the numbers, shops to approve or pause, bills and defaults, insurance to check, and the
// fees and limits (finance and superadmins). Every change is audited by the capital service.
import {useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {stageName} from '@pirento/shared';
import {StatsRow} from '../../components/ui/Blocks';
import {Button} from '../../components/ui/Button';
import {chip} from '../../components/ui/chip';
import {Field} from '../../components/ui/Field';
import {api, authFetch} from '../../lib/api/client';
import {useSession} from '../../lib/api/session';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';
import {DataTable} from './DataTable';

const money = (paise) => inr((paise ?? 0) / 100);
const TABS = [
  ['overview', 'Overview'],
  ['shops', 'Businesses'],
  ['bills', 'Bills and defaults'],
  ['insurance', 'Insurance'],
  ['settings', 'Settings'],
];

function Overview() {
  const o = useApi('/capital/staff/overview');
  if (o.error) return <p className="body">⚠ {o.error.message}</p>;
  if (!o.data) return null;
  const d = o.data;
  return (
    <div className="space-y-4">
      {!d.lendingOn && <p className="text-sm">⚠ Udhar, bills and P2P are off here (CAPITAL_LENDING is not on).</p>}
      <StatsRow
        compact
        stats={[
          {value: String(d.shops.requested ?? 0), label: 'businesses to approve'},
          {value: String(d.shops.approved ?? 0), label: 'businesses approved'},
          {value: String(d.insuranceToCheck), label: 'policies to check'},
          {value: money(d.open.paise), label: `open · ${d.open.n} bills`},
          {value: money(d.paid.paise), label: `collected · ${d.paid.n} bills`},
          {value: money(d.defaulted.paise), label: `defaulted · ${d.defaulted.n} bills`},
          {value: money(d.fees), label: 'fees earned'},
          {value: String(d.activeLoans), label: 'active P2P'},
        ]}
      />
    </div>
  );
}

function Decide({path, actions, onDone}) {
  const [error, setError] = useState('');
  const run = (body) => async () => {
    let reason = '';
    if (body.needsReason) {
      reason = window.prompt('Why? The person sees this.') ?? '';
      if (!reason.trim()) return;
    }
    setError('');
    try {
      await api(path, {method: 'PATCH', body: {...body.send, reason}});
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <span className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <button key={a.label} type="button" onClick={run(a)} className={chip(false)}>
          {a.label}
        </button>
      ))}
      {error && <span className="text-xs">⚠ {error}</span>}
    </span>
  );
}

function Shops() {
  const [status, setStatus] = useState('requested');
  const [q, setQ] = useState('');
  const list = useApi(`/capital/staff/merchants?status=${status}&q=${encodeURIComponent(q)}`);
  const actions = {
    requested: [
      {label: 'Approve', send: {action: 'approve'}},
      {label: 'Reject', send: {action: 'reject'}, needsReason: true},
    ],
    approved: [{label: 'Pause', send: {action: 'pause'}, needsReason: true}],
    paused: [{label: 'Approve again', send: {action: 'approve'}}],
    rejected: [],
  };
  const small = (lines) => (
    <span className="block space-y-0.5">
      {lines.filter(Boolean).map((l, i) => (
        <span key={i} className="block">
          {l}
        </span>
      ))}
    </span>
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div role="tablist" aria-label="Status" className="flex flex-wrap gap-2">
          {Object.keys(actions).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={status === s}
              onClick={() => setStatus(s)}
              className={chip(status === s)}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="w-64">
          <Field label="Name or GSTIN" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <p className="text-sm text-muted">
        Check the GSTIN on the GST portal: the legal name, state and status must match before you approve.
      </p>
      <DataTable
        error={list.error}
        rows={list.data}
        empty="No businesses here."
        columns={[
          {label: 'Sent', cell: (m) => formatDate(m.submittedAt ?? m.createdAt)},
          {
            label: 'Business',
            cell: (m) =>
              small([
                <span className="font-medium">{m.legalName || m.shopName}</span>,
                m.shopName,
                m.businessType,
                m.category,
              ]),
          },
          {label: 'Tax', cell: (m) => small([`GSTIN ${m.gstin || '—'}`, m.pan && `PAN ${m.pan}`, m.udyam])},
          {label: 'Address', cell: (m) => small([m.address, [m.city, m.state, m.pincode].filter(Boolean).join(', ')])},
          {label: 'Contact', cell: (m) => small([m.phone, m.email, m.website])},
          {label: 'Owner', cell: (m) => small([m.owner?.name, m.owner?.bharatId && `Bharat ID ${m.owner.bharatId}`])},
          {
            label: 'Action',
            cell: (m) => (
              <span className="block space-y-2">
                {m.reason && <span className="block text-xs text-muted">{m.reason}</span>}
                <Decide path={`/capital/staff/merchants/${m._id}`} actions={actions[m.status]} onDone={list.reload} />
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

const BILL_FILTERS = [
  ['defaulted', 'Defaults'],
  ['open', 'To sign'],
  ['signed', 'Signed'],
  ['collecting', 'From bank'],
  ['paid', 'Paid'],
];

function Bills() {
  const [status, setStatus] = useState('defaulted');
  const [q, setQ] = useState('');
  const list = useApi(`/capital/staff/bills?status=${status}&q=${encodeURIComponent(q)}`);
  const [note, setNote] = useState('');
  const collect = async (b) => {
    setNote('');
    try {
      const r = await api(`/capital/staff/bills/${b._id}/collect`, {method: 'POST'});
      setNote(`Bill #${b.no}: ${r.result}`);
      list.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div role="tablist" aria-label="Status" className="flex flex-wrap gap-2">
          {BILL_FILTERS.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={status === id}
              onClick={() => setStatus(id)}
              className={chip(status === id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="w-48">
          <Field
            label="Bill number"
            inputMode="numeric"
            value={q}
            onChange={(e) => setQ(e.target.value.replace(/\D/g, ''))}
          />
        </div>
      </div>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
      <DataTable
        error={list.error}
        rows={list.data}
        empty="No bills here."
        columns={[
          {label: 'Bill', cell: (b) => `#${b.no} · ${b.kind === 'p2p' ? 'P2P' : b.month}`},
          {label: 'Due', cell: (b) => formatDate(b.dueAt)},
          {label: 'Tries', cell: (b) => String(b.tries)},
          {label: 'Fee', right: true, cell: (b) => money(b.fee)},
          {label: 'Amount', right: true, cell: (b) => money(b.total)},
          {
            label: 'Action',
            cell: (b) =>
              ['open', 'signed', 'defaulted'].includes(b.status) ? (
                <button type="button" onClick={() => collect(b)} className={chip(false)}>
                  Try now
                </button>
              ) : (
                '—'
              ),
          },
        ]}
      />
    </div>
  );
}

function Insurance() {
  const list = useApi('/capital/staff/insurance?status=submitted');
  const open = async (p) => {
    const res = await authFetch(`/api/capital/staff/insurance/${p._id}/file`);
    if (!res.ok) return;
    window.open(URL.createObjectURL(await res.blob()), '_blank', 'noopener');
  };
  return (
    <DataTable
      error={list.error}
      rows={list.data}
      empty="No policy waits to be checked."
      columns={[
        {label: 'Sent', cell: (p) => formatDate(p.createdAt)},
        {label: 'Insurer', cell: (p) => `${p.insurer} · ${p.policyNo}`},
        {label: 'Cover', right: true, cell: (p) => money(p.cover)},
        {label: 'Expires', cell: (p) => formatDate(p.expiresOn)},
        {
          label: 'Document',
          cell: (p) => (
            <button type="button" onClick={() => open(p)} className="underline">
              Open
            </button>
          ),
        },
        {
          label: 'Decision',
          cell: (p) => (
            <Decide
              path={`/capital/staff/insurance/${p._id}`}
              actions={[
                {label: 'Verified', send: {decision: 'verified'}},
                {label: 'Reject', send: {decision: 'rejected'}, needsReason: true},
              ]}
              onDone={list.reload}
            />
          ),
        },
      ]}
    />
  );
}

const RUPEE_FIELDS = [
  ['flatFee', 'Flat fee per settlement (₹)'],
  ['esignAbove', 'Aadhaar eSign above (₹)'],
  ['insuranceAbove', 'Insurance needed above (₹)'],
  ['maxLimit', 'Highest limit for anyone (₹)'],
];

function Settings() {
  const {user} = useSession();
  const s = useApi('/capital/staff/settings');
  const [form, setForm] = useState(null);
  const [note, setNote] = useState('');
  const canEdit = ['finance', 'superadmin'].includes(user?.role);
  if (s.error) return <p className="body">⚠ {s.error.message}</p>;
  if (!s.data) return null;
  const f = form ?? {
    ...Object.fromEntries(RUPEE_FIELDS.map(([k]) => [k, s.data[k] / 100])),
    feePct: s.data.feeBps / 100,
    graceDays: s.data.graceDays,
    defaultAfterDays: s.data.defaultAfterDays,
    stageLimits: s.data.stageLimits.map((v) => v / 100),
  };
  const set = (k) => (e) => setForm({...f, [k]: e.target.value});
  const save = async (e) => {
    e.preventDefault();
    setNote('');
    try {
      await api('/capital/staff/settings', {
        method: 'PUT',
        body: {
          ...Object.fromEntries(RUPEE_FIELDS.map(([k]) => [k, Math.round(Number(f[k]) * 100)])),
          feeBps: Math.round(Number(f.feePct) * 100),
          graceDays: Number(f.graceDays),
          defaultAfterDays: Number(f.defaultAfterDays),
          stageLimits: f.stageLimits.map((v) => Math.round(Number(v) * 100)),
        },
      });
      setForm(null);
      s.reload();
      setNote('Saved.');
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={save} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <fieldset disabled={!canEdit} className="contents">
        <Field
          label="Fee on each settlement (%)"
          type="number"
          step="0.01"
          min="0"
          max="10"
          value={f.feePct}
          onChange={set('feePct')}
        />
        {RUPEE_FIELDS.map(([k, label]) => (
          <Field key={k} label={label} type="number" min="0" value={f[k]} onChange={set(k)} />
        ))}
        <Field
          label="Days after the month before a bill is cut (3–5)"
          type="number"
          min="3"
          max="5"
          value={f.graceDays}
          onChange={set('graceDays')}
        />
        <Field
          label="Days unpaid after due before a default"
          type="number"
          min="1"
          max="90"
          value={f.defaultAfterDays}
          onChange={set('defaultAfterDays')}
        />
        {f.stageLimits.map((v, i) => (
          <Field
            key={i}
            label={`Starting limit, stage ${i + 1}: ${stageName(i + 1)} (₹)`}
            type="number"
            min="0"
            value={v}
            onChange={(e) => setForm({...f, stageLimits: f.stageLimits.map((x, j) => (j === i ? e.target.value : x))})}
          />
        ))}
      </fieldset>
      <div className="space-y-3 sm:col-span-2">
        {note && (
          <p role="status" className="text-sm">
            {note}
          </p>
        )}
        {canEdit ? (
          <Button type="submit" variant="accent">
            Save settings
          </Button>
        ) : (
          <p className="text-sm text-muted">Finance and superadmins change these.</p>
        )}
        <p className="text-sm text-muted">
          A person’s limit starts at their stage’s amount, grows 10% for each bill paid on time (up to double) plus a
          fifth of what came into their wallet in 90 days, and never passes the highest limit.
        </p>
      </div>
    </form>
  );
}

const PANES = {overview: Overview, shops: Shops, bills: Bills, insurance: Insurance, settings: Settings};

export function CapitalAdmin() {
  const [params, setParams] = useSearchParams();
  const tab = PANES[params.get('tab')] ? params.get('tab') : 'overview';
  const Pane = PANES[tab];
  return (
    <div className="mt-8 space-y-8">
      <div className="no-scrollbar flex gap-2 overflow-x-auto" role="tablist">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams(id === 'overview' ? {} : {tab: id})}
            className={`shrink-0 ${chip(tab === id)}`}
          >
            {label}
          </button>
        ))}
      </div>
      <Pane />
    </div>
  );
}
