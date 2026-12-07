// Admin → Pirento Capital: the numbers, shops to approve or pause, bills and defaults, insurance to check, and the
// fees and limits (finance and superadmins). Every change is audited by the capital service.
import {StaffAi} from './StaffAi';
import {useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {stageName} from '@pirento/shared';
import {StatsRow} from '../../components/ui/Blocks';
import {Button} from '../../components/ui/Button';
import {chip} from '../../components/ui/chip';
import {Field} from '../../components/ui/Field';
import {api} from '../../lib/api/client';
import {useSession} from '../../lib/api/session';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';
import {DataTable} from './DataTable';

const money = (paise) => inr((paise ?? 0) / 100);
const TABS = [
  ['overview', 'Overview'],
  ['shops', 'Businesses'],
  ['collections', 'Collections'],
  ['bills', 'Bills and defaults'],
  ['insurance', 'Insurance and agreements'],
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
          {value: String((d.shops.requested ?? 0) + (d.shops.live_review ?? 0)), label: 'businesses to decide'},
          {value: String(d.shops.approved ?? 0), label: 'businesses approved'},
          {value: String(d.agreements), label: 'agreements in force'},
          {value: String(d.insurancePending), label: 'policies the insurer has not issued'},
          {value: money(d.open.paise), label: `open · ${d.open.n} bills`},
          {value: money(d.paid.paise), label: `collected · ${d.paid.n} bills`},
          {value: money(d.defaulted.paise), label: `defaulted · ${d.defaulted.n} bills`},
          {value: money(d.fees), label: 'fees earned'},
          {value: String(d.activeLoans), label: 'active P2P'},
        ]}
      />
      <Monthly />
    </div>
  );
}

const pct = (x) => `${Math.round(x * 100)}%`;

/** Month by month: billed, collected, defaulted, fees and the two rates. */
function Monthly() {
  const m = useApi('/capital/staff/monthly');
  return (
    <div className="space-y-3 pt-6">
      <h2 className="text-2xl">Month by month</h2>
      <DataTable
        error={m.error}
        rows={m.data}
        rowKey={(r) => r.month}
        empty="No bills yet."
        columns={[
          {label: 'Month', cell: (r) => r.month},
          {label: 'Bills', right: true, cell: (r) => String(r.bills)},
          {label: 'Billed', right: true, cell: (r) => money(r.billed)},
          {label: 'Collected', right: true, cell: (r) => money(r.collected)},
          {label: 'Collection rate', right: true, cell: (r) => pct(r.collectionRate)},
          {label: 'Defaulted', right: true, cell: (r) => money(r.defaulted)},
          {label: 'Default rate', right: true, cell: (r) => pct(r.defaultRate)},
          {label: 'Fees', right: true, cell: (r) => money(r.fees)},
        ]}
      />
    </div>
  );
}

/** One bill to chase: who to call, the notes so far, a new note, and a try now. */
function Chase({b, onChange}) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setNote('');
    try {
      await api(`/capital/staff/bills/${b._id}/notes`, {method: 'POST', body: {text}});
      setText('');
      onChange();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const collect = async () => {
    setNote('');
    try {
      setNote(`Try: ${(await api(`/capital/staff/bills/${b._id}/collect`, {method: 'POST'})).result}`);
      onChange();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <li className="space-y-3 border-b border-rule py-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <span>
          <span className="block font-medium">
            {b.customer?.name || '—'} · Bharat ID {b.customer?.bharatId || '—'}
          </span>
          <span className="text-sm text-muted">
            Bill #{b.no} · {b.kind === 'p2p' ? 'P2P' : b.month} · due {formatDate(b.dueAt)} · {b.status}
          </span>
        </span>
        <span className="flex items-center gap-3">
          {b.customer?.mobile && (
            <a href={`tel:${b.customer.mobile}`} className="underline">
              {b.customer.mobile}
            </a>
          )}
          <span className="num text-xl">{money(b.total)}</span>
        </span>
      </div>
      {b.notes?.length > 0 && (
        <ul className="space-y-1 text-sm">
          {b.notes.map((n) => (
            <li key={String(n.at)}>
              <span className="text-muted">
                {formatDate(n.at)} · {n.by}:
              </span>{' '}
              {n.text}
            </li>
          ))}
        </ul>
      )}
      <StaffAi path={`/capital/staff/bills/${b._id}/ai-script`} />
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field
            label="Note from the call"
            required
            minLength={2}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <button type="submit" className={chip(false)}>
          Save note
        </button>
        {b.status !== 'collecting' && (
          <button type="button" onClick={collect} className={chip(false)}>
            Try now
          </button>
        )}
      </form>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
    </li>
  );
}

/** Bills to chase: due within 3 days, overdue or defaulted, oldest first. */
function Collections() {
  const list = useApi('/capital/staff/collections');
  const buckets = useApi('/capital/staff/collections/buckets');
  if (list.error) return <p className="body">⚠ {list.error.message}</p>;
  if (!list.data) return null;
  return (
    <div className="space-y-4">
      {buckets.data && (
        <StatsRow
          stats={buckets.data.map((b) => ({
            value: `${inr(b.total / 100)} · ${b.bills}`,
            label: `${b.days} days past due`,
          }))}
        />
      )}
      <p className="text-sm text-muted">
        Call politely, never threaten, and only the customer. Note what was said and any date they promise.
      </p>
      {list.data.length === 0 && <p className="body">Nothing to chase.</p>}
      <ul className="border-t border-rule">
        {list.data.map((b) => (
          <Chase key={b._id} b={b} onChange={list.reload} />
        ))}
      </ul>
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
  // Each status, and what the team may do there (the service moves it one step).
  const actions = {
    requested: [
      {label: 'Approve request', send: {action: 'approve'}},
      {label: 'Reject', send: {action: 'reject'}, needsReason: true},
    ],
    invited: [],
    live_review: [
      {label: 'Approve live', send: {action: 'approve'}},
      {label: 'Reject', send: {action: 'reject'}, needsReason: true},
    ],
    approved: [{label: 'Pause', send: {action: 'pause'}, needsReason: true}],
    paused: [{label: 'Approve again', send: {action: 'approve'}}],
    rejected: [],
  };
  const tabLabel = {live_review: 'live review', invited: 'invited (owner to finish)'};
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
              {tabLabel[s] ?? s}
            </button>
          ))}
        </div>
        <div className="w-64">
          <Field label="Name or GSTIN" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <p className="text-sm text-muted">
        Approving a request makes or finds the owner’s account and sends a sign-in link by email and SMS. The owner then
        adds their Bharat ID for the live review. Check the GSTIN on the GST portal (legal name, state, active) at both
        steps.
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
          {label: 'Contact', cell: (m) => small([m.contactName, m.phone, m.email, m.website])},
          {label: 'Owner', cell: (m) => small([m.owner?.name, m.owner?.bharatId && `Bharat ID ${m.owner.bharatId}`])},
          {
            label: 'Risk',
            cell: (m) =>
              m.risk?.bills ? (
                <span className={m.risk.rate >= 0.2 ? 'font-medium' : 'text-muted'}>
                  {m.risk.rate >= 0.2 && '⚠ '}
                  {m.risk.defaults} of {m.risk.bills} bills defaulted ({Math.round(m.risk.rate * 100)}%)
                </span>
              ) : (
                '—'
              ),
          },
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

const INS = [
  ['active', 'Active'],
  ['pending', 'Not issued yet'],
  ['failed', 'Failed'],
];

function Insurance() {
  const [status, setStatus] = useState('active');
  const list = useApi(`/capital/staff/insurance?status=${status}`);
  const agreements = useApi('/capital/staff/agreements');
  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <h2 className="text-2xl">Credit insurance</h2>
        <p className="text-sm text-muted">
          Bought by borrowers through Capital from the insurer’s API. A policy not issued yet is tried again with the
          same reference on the person’s next visit; a refused one has its premium returned to the wallet.
        </p>
        <div role="tablist" aria-label="Status" className="flex flex-wrap gap-2">
          {INS.map(([id, label]) => (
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
        <DataTable
          error={list.error}
          rows={list.data}
          empty="No policies here."
          columns={[
            {label: 'Bought', cell: (p) => formatDate(p.createdAt)},
            {label: 'Policy', cell: (p) => `${p.insurer}${p.policyNo ? ` · ${p.policyNo}` : ''}`},
            {label: 'Until', cell: (p) => (p.expiresOn ? formatDate(p.expiresOn) : '—')},
            {label: 'Premium', right: true, cell: (p) => money(p.premium)},
            {label: 'Cover', right: true, cell: (p) => money(p.cover)},
            {label: 'Note', cell: (p) => p.reason || '—'},
          ]}
        />
      </div>
      <div className="space-y-4">
        <h2 className="text-2xl">Credit agreements in force</h2>
        <DataTable
          error={agreements.error}
          rows={agreements.data}
          empty="No agreements signed yet."
          columns={[
            {label: 'Agreement', cell: (a) => `#${a.no}`},
            {label: 'From', cell: (a) => formatDate(a.startsAt)},
            {label: 'To', cell: (a) => formatDate(a.endsAt)},
            {label: 'Policy', cell: (a) => a.policyNo || '—'},
            {label: 'Limit', right: true, cell: (a) => money(a.limit)},
          ]}
        />
      </div>
    </div>
  );
}

const RUPEE_FIELDS = [
  ['flatFee', 'Flat fee per settlement (₹)'],
  ['aadhaarAbove', 'Approvals above this need an Aadhaar OTP; below, PIN and date of birth (₹)'],
  ['esignAbove', 'Bills and P2P above this are signed with Aadhaar eSign (₹)'],
  ['agreementFee', 'Fee for the yearly agreement, e-stamp and eSign (₹)'],
  ['maxLimit', 'Highest limit for anyone (₹)'],
  ['basicLimit', 'Highest limit for a Basic Bharat ID, before the video KYC (₹)'],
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
    maxEntriesPerDay: s.data.maxEntriesPerDay,
    maxShopsPerDay: s.data.maxShopsPerDay,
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
          maxEntriesPerDay: Number(f.maxEntriesPerDay),
          maxShopsPerDay: Number(f.maxShopsPerDay),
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
        <Field
          label="Most udhar entries one customer may take in a day"
          type="number"
          min="1"
          max="200"
          value={f.maxEntriesPerDay}
          onChange={set('maxEntriesPerDay')}
        />
        <Field
          label="Most shops one customer may take udhar at in a day"
          type="number"
          min="1"
          max="50"
          value={f.maxShopsPerDay}
          onChange={set('maxShopsPerDay')}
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

const PANES = {
  overview: Overview,
  shops: Shops,
  collections: Collections,
  bills: Bills,
  insurance: Insurance,
  settings: Settings,
};

// Collections staff work only the bills (ACCESS.collections); everyone else in Capital sees every tab.
const BILLS_WORK = ['collections', 'bills'];

export function CapitalAdmin() {
  const [params, setParams] = useSearchParams();
  const {user} = useSession();
  const tabs = user?.role === 'collections' ? TABS.filter(([id]) => BILLS_WORK.includes(id)) : TABS;
  const first = tabs[0][0];
  const tab = tabs.some(([id]) => id === params.get('tab')) ? params.get('tab') : first;
  const Pane = PANES[tab];
  return (
    <div className="mt-8 space-y-8">
      <div className="no-scrollbar flex gap-2 overflow-x-auto" role="tablist">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams(id === first ? {} : {tab: id})}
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
