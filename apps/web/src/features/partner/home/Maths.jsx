// Pirento One's home: pick a plan, a line and what the client pays, and see the commission (rateOf, shareOf).
import {useState} from 'react';
import {ONE_LINES, rateOf, shareOf} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';
import {inr} from '../../../lib/format';

const copy = productHome.oneMaths;
const box =
  'mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base outline-none focus:border-ink';

export function OneMaths({plans, n, inverse}) {
  const [planId, setPlanId] = useState('');
  const [line, setLine] = useState(ONE_LINES[0].key);
  const [amount, setAmount] = useState('10000');
  const plan = plans.find((p) => p._id === planId) ?? plans[0];
  const pct = rateOf(plan, line);
  const earn = shareOf(Math.max(0, Math.round(Number(amount) * 100) || 0), pct) / 100;
  return (
    <Section id="maths" inverse={inverse}>
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      {!plans.length ? (
        <p className="mt-12 text-muted">{copy.noPlans}</p>
      ) : (
        <div className="mt-16 grid gap-12 lg:grid-cols-12">
          <div className="grid gap-6 lg:col-span-6" data-reveal>
            <label className="block">
              <span className="text-sm font-medium">{copy.plan}</span>
              <select value={plan?._id} onChange={(e) => setPlanId(e.target.value)} className={box}>
                {plans.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">{copy.line}</span>
              <select value={line} onChange={(e) => setLine(e.target.value)} className={box}>
                {ONE_LINES.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">{copy.amount}</span>
              <input
                type="number"
                min="0"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={box}
              />
            </label>
          </div>
          <div className="lg:col-span-6 lg:self-center" data-reveal>
            <p className="text-sm text-muted">{copy.earn}</p>
            <output className="num mt-2 block text-[clamp(3rem,8vw,6rem)]!">{inr(earn)}</output>
            <p className="mt-2 text-muted">{copy.rate(pct)}</p>
          </div>
        </div>
      )}
    </Section>
  );
}
