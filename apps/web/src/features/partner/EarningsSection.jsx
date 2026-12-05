// Pirento One → Earnings: each line's rate on the member's plan, commissions on clients' wallet sales, the year's
// statement month by month, and the PAN that TDS is kept against.
import {useState} from 'react';
import {oneLine, panProblem} from '@pirento/shared';
import {StatsRow} from '../../components/ui/Blocks';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {Tag} from '../../components/ui/Tag';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';

const copy = appDashboards.one.earnings;
const money = (paise) => inr(paise / 100);
// The financial year now (India): April to March.
const india = new Date(Date.now() + 330 * 60_000);
const THIS_FY = india.getUTCFullYear() - (india.getUTCMonth() < 3 ? 1 : 0);
const SALE_TAG = {held: 'Waiting', paying: 'Waiting', paid: 'Paid', void: 'Refunded'};

function PanForm({me, reload}) {
  const [form, setForm] = useState({name: me.pan?.name ?? '', pan: ''});
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    const problem = panProblem(form.pan.trim().toUpperCase());
    if (problem) return setError(problem);
    setError('');
    try {
      await api('/orders/partner/pan', {method: 'PUT', body: form});
      setForm({...form, pan: ''});
      reload();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} noValidate className="max-w-2xl space-y-6">
      <p className="body">{copy.pan.intro}</p>
      {me.pan && <p className="text-sm">{copy.pan.saved(me.pan.last4)}</p>}
      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label={copy.pan.name}
          required
          value={form.name}
          onChange={(e) => setForm({...form, name: e.target.value})}
          maxLength={80}
        />
        <Field
          label={copy.pan.number}
          required
          value={form.pan}
          onChange={(e) => setForm({...form, pan: e.target.value.toUpperCase()})}
          maxLength={10}
          autoComplete="off"
          error={error}
        />
      </div>
      <Button type="submit" variant="outline">
        {copy.pan.save}
      </Button>
    </form>
  );
}

export function EarningsSection({me, reload}) {
  const [fy, setFy] = useState(THIS_FY);
  const statement = useApi(`/orders/partner/statement?fy=${fy}`);
  const s = statement.data;
  const sales = me.sales ?? [];
  return (
    <>
      <DashSection n={1} id="rates" label={copy.rates.label} title={copy.rates.title}>
        <ul className="border-t border-rule">
          {me.rates.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-4 border-b border-rule py-3">
              <span>{r.name}</span>
              <span className="tabular-nums">{r.pct > 0 ? `${r.pct}%` : '—'}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">{copy.ratesNote(me.level)}</p>
        <p className="mt-2 text-sm text-muted">{me.tds?.on ? copy.tdsOn(me.tds) : copy.tdsOff}</p>
      </DashSection>
      <DashSection n={2} id="sales" label={copy.sales.label} title={copy.sales.title}>
        {sales.length === 0 && <p className="body text-muted">{copy.sales.empty}</p>}
        <ul className="border-t border-rule">
          {sales.map((r) => (
            <li key={r._id} className="flex flex-wrap items-center justify-between gap-4 border-b border-rule py-3">
              <span className="min-w-0">
                <span className="block">{oneLine(r.key)?.name ?? r.key}</span>
                <span className="text-xs text-muted">
                  {r.invoiceNo} · {formatDate(r.createdAt)} · sale {money(r.sale)}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <Tag tone={r.status === 'paid' ? 'accent' : 'rule'}>{SALE_TAG[r.status]}</Tag>
                <span className="tabular-nums">{money(r.amount - (r.tds ?? 0))}</span>
              </span>
            </li>
          ))}
        </ul>
      </DashSection>
      <DashSection
        n={3}
        id="statement"
        label={copy.statement.label}
        title={copy.statement.title}
        action={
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
        }
      >
        {statement.error && <p className="body">⚠ {statement.error.message}</p>}
        {s && (
          <>
            <StatsRow
              compact
              stats={[
                {value: money(s.total.sale), label: 'Your clients paid'},
                {value: money(s.total.gross), label: 'Commission'},
                {value: money(s.total.tds), label: 'TDS kept'},
                {value: money(s.total.gross - s.total.tds), label: 'Paid to your wallet'},
              ]}
            />
            {s.byMonth.length === 0 && <p className="body mt-6 text-muted">{copy.statement.empty}</p>}
            <ul className="mt-6 border-t border-rule">
              {s.byMonth.map((m) => (
                <li key={m.key} className="flex flex-wrap justify-between gap-4 border-b border-rule py-3">
                  <span>{new Date(`${m.key}-01`).toLocaleDateString('en-IN', {month: 'long', year: 'numeric'})}</span>
                  <span className="tabular-nums text-sm">
                    {money(m.gross)} · TDS {money(m.tds)} · net {money(m.gross - m.tds)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </DashSection>
      <DashSection n={4} id="pan" label={copy.pan.label} title={copy.pan.title}>
        <PanForm me={me} reload={reload} />
      </DashSection>
    </>
  );
}
