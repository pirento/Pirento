// Black → Income tax: the year's sales from the person's books and the least income they may show under
// presumptive taxation (blackItr.js), with the cash part they type in, then the tax in both regimes (TaxCompute). The
// filing is our team's (black-itr), the portal's, or through an ERI once its keys are set.
import {useState} from 'react';
import {PRESUMPTIVE, PRESUMPTIVE_CHECKED, financialYear, presumptive} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {chip} from '../../../components/ui/chip';
import {blackBooks} from '../../../data/site';
import {useApi} from '../../../lib/api/useApi';
import {Select, rs, toPaise} from './ui';
import {TaxCompute} from './TaxCompute';
import {years} from './Reports';

const copy = blackBooks.itr;

export function Itr() {
  // Last year first: the one whose return is due.
  const [fy, setFy] = useState(() => years()[1] ?? financialYear(new Date()));
  const [kind, setKind] = useState('business');
  const [cash, setCash] = useState('');
  const r = useApi(`/black/books/reports?fy=${fy}`);
  const receipts = r.data?.total.out.taxable ?? 0;
  const p = presumptive({receipts, cash: toPaise(cash) ?? 0, kind});
  const rule = PRESUMPTIVE[kind];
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
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <Select label={copy.kind} value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.keys(PRESUMPTIVE).map((k) => (
            <option key={k} value={k}>
              {copy.kinds[k]}
            </option>
          ))}
        </Select>
        <Field
          label={copy.cash}
          inputMode="decimal"
          value={cash}
          onChange={(e) => setCash(e.target.value.replace(/[^\d.]/g, ''))}
        />
      </div>
      {r.data && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [copy.receipts, rs(receipts), copy.receiptsNote],
            [copy.digital, rs(p.digital), copy.rates(rule)],
            [copy.least, rs(p.least), copy.leastNote(rule.section)],
          ].map(([label, value, note]) => (
            <div key={label} className="rounded-[18px] border border-rule p-4">
              <p className="text-sm text-muted">{label}</p>
              <p className="mt-1 text-xl tabular-nums">{value}</p>
              <p className="mt-1 text-xs text-muted">{note}</p>
            </div>
          ))}
        </div>
      )}
      {r.data && <p className="text-sm">{p.within ? copy.within(rs(p.limit)) : copy.over(rs(p.limit))}</p>}
      <ul className="list-disc space-y-2 pl-5 text-sm text-muted">
        {copy.points.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {r.data && <TaxCompute key={fy + kind} fy={fy} business={p.within ? p.least : 0} presumptive={p.within} />}
      <section className="space-y-3 rounded-[18px] border border-rule p-5">
        <p className="font-medium">{copy.file.title}</p>
        <p className="text-sm text-muted">{copy.file.body}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button to="/checkout/black-itr">{copy.file.team}</Button>
          <Button to="/checkout/talk-to-ca" variant="outline">
            {copy.file.ca}
          </Button>
        </div>
      </section>
      <p className="text-xs text-muted">{copy.caveat(PRESUMPTIVE_CHECKED)}</p>
    </div>
  );
}
