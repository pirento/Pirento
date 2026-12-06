// Black → Billing, for a professional: today's charged work so far, what each piece costs (admin's prices), the daily
// bills with their lines, Pay now from the wallet, and bank auto-pay (an eNACH mandate in Digio's SDK) for days the
// wallet is short. Nothing here for a person who only works on their own books: they pay as they go.
import {useState} from 'react';
import {WORK_KINDS, PRICED_WORK} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {blackPro} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {day, useDigio} from '../../capital/parts';
import {Note, rs} from '../books/ui';

const copy = blackPro.bills;
const auto = blackPro.autopay;

function BillLines({id}) {
  const r = useApi(`/black/pro/bills/${id}`);
  if (r.error) return <p className="text-sm text-muted">⚠ {r.error.message}</p>;
  if (!r.data) return null;
  return (
    <ul className="mt-3 space-y-1 text-sm">
      {r.data.lines.map((u) => (
        <li key={u._id} className="flex justify-between gap-3">
          <span className="min-w-0 break-words">
            {u.client} · {WORK_KINDS[u.kind]}
            {u.note && ` · ${u.note}`}
          </span>
          <span className="tabular-nums">{rs(u.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

function Bill({b, onDone}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const pay = async () => {
    setNote('');
    try {
      await api(`/black/pro/bills/${b._id}/pay`, {method: 'POST'});
      onDone();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <li className="border-b border-rule py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-w-0 text-left text-sm">
          <span className="block font-medium">
            #{b.no} · {day(`${b.day}T00:00:00+05:30`)}
          </span>
          <span className="block text-muted">
            {copy.status[b.status]} {b.status === 'paid' && copy.via[b.via]} · {copy.todayCount(b.count)}
            {b.reason && b.status === 'failed' && ` · ${b.reason}`}
          </span>
        </button>
        <span className="flex items-center gap-4">
          <span className="tabular-nums">{rs(b.total)}</span>
          {['open', 'failed'].includes(b.status) && (
            <Button variant="outline" icon={null} onClick={pay}>
              {copy.pay}
            </Button>
          )}
        </span>
      </div>
      <Note note={note} />
      {open && <BillLines id={b._id} />}
    </li>
  );
}

function AutoPay({d, onDone}) {
  const digio = useDigio(d.digio);
  const [max, setMax] = useState('5000');
  const [mobile, setMobile] = useState('');
  const [note, setNote] = useState('');
  const m = d.mandate;
  const run = async (fn) => {
    setNote('');
    try {
      await fn();
      onDone();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <section className="space-y-4 rounded-[18px] border border-rule p-5">
      <p className="font-medium">{auto.title}</p>
      <p className="text-sm text-muted">{auto.body}</p>
      {!d.mandateOn ? (
        <p className="text-sm">{auto.off} · Expected</p>
      ) : m?.status === 'active' ? (
        <p className="text-sm">{auto.active(rs(m.maxAmount))}</p>
      ) : (
        <>
          {m && <p className="text-sm">{auto.state[m.status]}</p>}
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                await digio(() => api('/black/pro/mandate', {method: 'POST', body: {maxRupees: Number(max), mobile}}));
                await api('/black/pro/mandate/check', {method: 'POST'});
              });
            }}
          >
            <div className="w-40">
              <Field
                label={auto.max}
                type="number"
                min="1000"
                max="1000000"
                required
                value={max}
                onChange={(e) => setMax(e.target.value)}
              />
            </div>
            <div className="w-48">
              <Field
                label={auto.mobile}
                inputMode="numeric"
                maxLength={10}
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline" icon={null}>
              {auto.start}
            </Button>
            {m && (
              <Button
                type="button"
                variant="outline"
                icon={null}
                onClick={() => run(() => api('/black/pro/mandate/check', {method: 'POST'}))}
              >
                {auto.check}
              </Button>
            )}
          </form>
        </>
      )}
      <Note note={note} />
    </section>
  );
}

export function Billing() {
  const me = useApi('/black/pro/me');
  const bills = useApi('/black/pro/bills');
  const d = me.data;
  if (me.error) return <p className="text-muted">⚠ {me.error.message}</p>;
  if (!d) return null;
  if (d.pro?.status !== 'approved') return <p className="body">{copy.notPro}</p>;
  const reload = () => (me.reload(), bills.reload());
  const priced = PRICED_WORK.filter((k) => d.workPrices[k]);
  return (
    <div className="space-y-12">
      <p className="body -mt-2">{copy.how}</p>
      {d.pro.held && (
        <div role="alert" className="space-y-3 rounded-[18px] border border-ink p-5">
          <p>{copy.held}</p>
          <Button to="/black/dashboard/wallet" variant="outline" icon={null}>
            {copy.wallet}
          </Button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[18px] border border-rule p-5">
          <p className="text-sm text-muted">{copy.today}</p>
          <p className="mt-1 text-2xl tabular-nums">{rs(d.today.amount)}</p>
          <p className="mt-1 text-xs text-muted">{copy.todayCount(d.today.count)}</p>
        </div>
        <div className="rounded-[18px] border border-rule p-5 text-sm">
          <p className="text-muted">{copy.prices}</p>
          <ul className="mt-2 space-y-1">
            {PRICED_WORK.map((k) => (
              <li key={k} className="flex justify-between gap-3">
                <span>{WORK_KINDS[k]}</span>
                <span className="tabular-nums">{priced.includes(k) ? rs(d.workPrices[k]) : copy.free}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">{copy.docPrice}</p>
          {d.proLimit ? <p className="mt-1 text-xs text-muted">{copy.limit(rs(d.proLimit))}</p> : null}
        </div>
      </div>
      <section className="space-y-3">
        <p className="eyebrow">{copy.list}</p>
        <ul className="border-t border-rule">
          {bills.data?.length === 0 && <li className="py-3 text-sm text-muted">{copy.none}</li>}
          {bills.data?.map((b) => (
            <Bill key={b._id} b={b} onDone={reload} />
          ))}
        </ul>
        {bills.error && <p className="text-sm text-muted">⚠ {bills.error.message}</p>}
      </section>
      <AutoPay d={d} onDone={reload} />
    </div>
  );
}
