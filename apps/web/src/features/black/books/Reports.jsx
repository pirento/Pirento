// Black → Reports: a financial year counted from the person's own books (their invoices, sales copies, purchase
// bills and bank lines): the year's totals, each month's GST out and in, sales less purchases, the bank, and what
// clients still owe by age, with a CSV for their accountant, and the books check (blackAudit.js) with a CA's review
// as our team's service. Figures to check, never a filed return or an audit.
import {useState} from 'react';
import {AGE_BUCKETS, financialYear} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {chip} from '../../../components/ui/chip';
import {blackBooks} from '../../../data/site';
import {saveFile} from '../../../lib/api/binary';
import {useApi} from '../../../lib/api/useApi';
import {Note, rs} from './ui';

const copy = blackBooks.reports;
const gst = (x) => x.cgst + x.sgst + x.igst;
const monthName = (ym) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', {month: 'short', year: 'numeric', timeZone: 'UTC'});

export function years() {
  const now = financialYear(new Date());
  const start = 2000 + Number(now.slice(0, 2));
  return [0, 1, 2].map((i) => `${String(start - i).slice(2)}-${String(start - i + 1).slice(2)}`);
}

function Figure({label, value, note}) {
  return (
    <div className="rounded-[18px] border border-rule p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-xl tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

/** The profit and loss account: sales less purchases, other income and expenses by head, then the net. */
function ProfitLoss({pl}) {
  const t = copy.pl;
  const row = (label, value, strong) => (
    <li key={label} className={`flex justify-between gap-3 border-b border-rule py-2 ${strong ? 'font-medium' : ''}`}>
      <span className="min-w-0 break-words">{label}</span>
      <span className="tabular-nums">{value}</span>
    </li>
  );
  return (
    <section className="space-y-4">
      <p className="eyebrow">{t.title}</p>
      <ul className="max-w-2xl border-t border-rule text-sm">
        {row(t.sales, rs(pl.sales))}
        {row(t.purchases, `− ${rs(pl.purchases)}`)}
        {row(t.gross, rs(pl.gross), true)}
        {pl.income.map((x) => row(`${t.income}: ${x.label}`, rs(x.amount)))}
        {pl.expenses.map((x) => row(x.label, `− ${rs(x.amount)}`))}
        {row(pl.net < 0 ? t.loss : t.net, rs(Math.abs(pl.net)), true)}
      </ul>
      {pl.apart.length > 0 && (
        <div className="max-w-2xl space-y-2 text-sm">
          <p className="text-muted">{t.apart}</p>
          <ul className="border-t border-rule">
            {pl.apart.map((x) => row(x.label, `${x.amount < 0 ? '− ' : ''}${rs(Math.abs(x.amount))}`))}
          </ul>
        </div>
      )}
      {pl.loose.count > 0 && <p className="text-sm">{t.loose(pl.loose.count, rs(pl.loose.in), rs(pl.loose.out))}</p>}
      <p className="text-xs text-muted">{t.note}</p>
    </section>
  );
}

export function Reports() {
  const [fy, setFy] = useState(financialYear(new Date()));
  const r = useApi(`/black/books/reports?fy=${fy}`);
  const [note, setNote] = useState('');
  const d = r.data;
  const empty = d && !Object.values(d.counts).some(Boolean);
  return (
    <div className="space-y-10">
      <p className="body -mt-2">{copy.intro}</p>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={copy.year}>
        {years().map((y) => (
          <button key={y} type="button" onClick={() => setFy(y)} aria-pressed={y === fy} className={chip(y === fy)}>
            {copy.fy(y)}
          </button>
        ))}
      </div>
      {r.error && <p className="text-muted">⚠ {r.error.message}</p>}
      {d && empty && <p className="text-muted">{copy.empty}</p>}
      {d && !empty && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Figure label={copy.sales} value={rs(d.total.out.taxable)} note={copy.beforeGst} />
            <Figure label={copy.purchases} value={rs(d.total.in.taxable)} note={copy.beforeGst} />
            <Figure label={copy.margin} value={rs(d.total.margin)} note={copy.marginNote} />
            <Figure label={copy.gstOut} value={rs(gst(d.total.out))} />
            <Figure label={copy.gstIn} value={rs(gst(d.total.in))} />
            <Figure label={copy.gstNet} value={rs(d.total.gstNet)} note={copy.gstNetNote} />
          </div>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="eyebrow">{copy.byMonth}</p>
              <Button
                variant="outline"
                icon={null}
                onClick={() =>
                  saveFile(`/black/books/reports.csv?fy=${fy}`, `pirento-black-${fy}.csv`).catch((e) =>
                    setNote(`⚠ ${e.message}`),
                  )
                }
              >
                {copy.csv}
              </Button>
            </div>
            <Note note={note} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-sm">
                <thead>
                  <tr className="border-b border-rule text-left text-muted">
                    {copy.cols.map((c, i) => (
                      <th key={c} scope="col" className={`py-2 pr-3 font-normal ${i ? 'text-right' : ''}`}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...d.months, {...d.total, month: null}].map((m) => (
                    <tr key={m.month ?? 'total'} className={`border-b border-rule ${m.month ? '' : 'font-medium'}`}>
                      <th scope="row" className="py-2 pr-3 text-left font-normal">
                        {m.month ? monthName(m.month) : copy.total}
                      </th>
                      {[
                        m.out.taxable,
                        gst(m.out),
                        m.in.taxable,
                        gst(m.in),
                        m.gstNet,
                        m.margin,
                        m.bankIn,
                        m.bankOut,
                      ].map((v, i) => (
                        <td key={i} className="py-2 pr-3 text-right tabular-nums">
                          {rs(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <ProfitLoss pl={d.pl} />

          <section className="space-y-4">
            <p className="eyebrow">{copy.owed}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {AGE_BUCKETS.map((b) => (
                <Figure key={b.id} label={b.label} value={rs(d.owed.buckets[b.id])} />
              ))}
            </div>
            {d.owed.parties.length > 0 && (
              <ul className="border-t border-rule text-sm">
                {d.owed.parties.map((p) => (
                  <li key={p.party} className="flex justify-between gap-3 border-b border-rule py-2">
                    <span className="min-w-0 break-words">{p.party}</span>
                    <span className="tabular-nums">{rs(p.open)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="text-sm text-muted">{copy.counted(d.counts)}</p>

          <section className="space-y-4">
            <p className="eyebrow">{copy.check.title}</p>
            {d.check.length === 0 && <p className="text-sm">{copy.check.clean}</p>}
            <ul className="space-y-3">
              {d.check.map((f) => (
                <li key={f.id} className="border-b border-rule pb-3 text-sm">
                  <p>
                    <span className="font-medium">{copy.check[f.level]}</span> {f.text}
                  </p>
                  {f.items.length > 0 && <p className="mt-1 break-words text-muted">{f.items.join(', ')}</p>}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section className="space-y-3 rounded-[18px] border border-rule p-5">
        <p className="font-medium">{copy.check.ca.title}</p>
        <p className="text-sm text-muted">{copy.check.ca.body}</p>
        <div className="flex flex-wrap gap-3">
          <Button to="/checkout/black-ai-audit">{copy.check.ca.book}</Button>
          <Button to="/checkout/talk-to-ca" variant="outline">
            {copy.check.ca.talk}
          </Button>
        </div>
      </section>
      <p className="text-xs text-muted">{copy.caveat}</p>
    </div>
  );
}
