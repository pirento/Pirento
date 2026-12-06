// Black → Income tax → both regimes: the person's figures for the year, worked out by incomeTax (blackTax.js) in the
// browser as they type, side by side with the regime that costs less and the ITR form that fits; filed in the regime
// that costs less through FileReturn (the server works it out again).
import {useState} from 'react';
import {TAX_CHECKED, incomeTax} from '@pirento/shared';
import {Field} from '../../../components/ui/Field';
import {blackBooks} from '../../../data/site';
import {FileReturn} from './FileReturn';
import {Select, rs, toPaise} from './ui';

const copy = blackBooks.itr.compute;
const GROUPS = {
  income: ['salary', 'hraExempt', 'profTax', 'rent', 'homeLoanInterest', 'business', 'otherSources', 'savingsInterest'],
  gains: ['stcg111A', 'stcgOther', 'ltcg112A', 'ltcgOther'],
  deductions: ['c80C', 'ccd1B', 'ccd2', 'd80D', 'otherDeductions'],
  paid: ['tds', 'advanceTax', 'selfAssessment'],
};

/** `business` is the least presumptive income from the books (paise), used until the person types their own. */
export function TaxCompute({fy, business, presumptive: fromBooks}) {
  const [v, setV] = useState({});
  const [age, setAge] = useState('below60');
  const [resident, setResident] = useState(true);
  const [presumptive, setPresumptive] = useState(fromBooks);
  const input = {
    ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toPaise(x) ?? 0])),
    ...(v.business === undefined && {business}),
    age,
    resident,
    presumptive,
  };
  const r = incomeTax(input);
  const shown = (k) => (k === 'business' && v.business === undefined ? String((business ?? 0) / 100) : (v[k] ?? ''));
  return (
    <section className="space-y-8 rounded-[18px] border border-rule p-5">
      <div className="space-y-2">
        <p className="font-medium">{copy.title}</p>
        <p className="text-sm text-muted">{copy.body}</p>
      </div>

      <fieldset className="space-y-4">
        <legend className="eyebrow mb-3">{copy.groups.you}</legend>
        <div className="grid gap-4 md:grid-cols-3">
          <Select label={copy.age} value={age} onChange={(e) => setAge(e.target.value)}>
            {Object.entries(copy.ages).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
          {[
            [copy.resident, resident, setResident],
            [copy.presumptive, presumptive, setPresumptive],
          ].map(([label, on, set]) => (
            <label key={label} className="flex items-center gap-3 self-end py-3 text-sm">
              <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="size-4" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {Object.entries(GROUPS).map(([g, keys]) => (
        <fieldset key={g} className="space-y-4">
          <legend className="eyebrow mb-3">{copy.groups[g]}</legend>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {keys.map((k) => (
              <Field
                key={k}
                label={copy.fields[k]}
                inputMode="decimal"
                value={shown(k)}
                onChange={(e) => setV({...v, [k]: e.target.value.replace(/[^\d.]/g, '')})}
              />
            ))}
          </div>
        </fieldset>
      ))}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[26rem] text-sm">
          <thead>
            <tr className="border-b border-rule text-left text-muted">
              <th scope="col" className="py-2 pr-3 font-normal" />
              {['new', 'old'].map((k) => (
                <th
                  key={k}
                  scope="col"
                  className={`py-2 pr-3 text-right font-normal ${r.better === k ? 'text-ink' : ''}`}
                >
                  {copy.regimes[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {copy.rows.map(([k, label]) => (
              <tr key={k} className={`border-b border-rule ${k === 'tax' || k === 'totalIncome' ? 'font-medium' : ''}`}>
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  {label}
                </th>
                {['new', 'old'].map((g) => (
                  <td key={g} className="py-2 pr-3 text-right tabular-nums">
                    {rs(r[g][k])}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="font-medium">
              <th scope="row" className="py-2 pr-3 text-left">
                {copy.balanceRow}
              </th>
              {['new', 'old'].map((g) => (
                <td key={g} className="py-2 pr-3 text-right tabular-nums">
                  {copy.balance(r[g].balance)} {rs(Math.abs(r[g].balance))}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="space-y-2 text-sm">
        <p className="font-medium">
          {r.saves ? copy.better(copy.regimes[r.better].toLowerCase().replace(' regime', ''), rs(r.saves)) : copy.same}
        </p>
        <p>{copy.form(r.form)}</p>
        <p className="text-muted">{copy.switch}</p>
        <p className="text-muted">{copy.left}</p>
        <p className="text-xs text-muted">{blackBooks.itr.caveat(TAX_CHECKED)}</p>
      </div>
      <FileReturn
        kind="itr"
        period={fy}
        figures={() => ({input, regime: r.better})}
        onPrefill={(p) => setV({...v, ...Object.fromEntries(Object.entries(p).map(([k, x]) => [k, String(x / 100)]))})}
      />
    </section>
  );
}
