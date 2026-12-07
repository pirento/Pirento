// Capital's home: slide to an amount and see how it is approved, how a bill of that size is signed, and the fee,
// all from the team's default settings (CAPITAL_DEFAULTS; admin may change them).
import {useState} from 'react';
import {CAPITAL_DEFAULTS, feeOf} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';
import {inr} from '../../../lib/format';

const copy = productHome.capitalApproval;
const D = CAPITAL_DEFAULTS;
// Rupee stops on the slider, so both thresholds fall on one and the scale stays easy at the small end.
const STOPS = [500, 1000, 2500, 5000, 10000, 15000, 25000, 50000, 100000, 250000, 500000].filter(
  (r) => r * 100 <= D.maxLimit,
);

function Row({label, value}) {
  return (
    <div className="border-t border-rule py-6">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-2 text-xl">{value}</dd>
    </div>
  );
}

export function CapitalApproval({n, inverse}) {
  const [at, setAt] = useState(3);
  const paise = STOPS[at] * 100;
  return (
    <Section id="approval" inverse={inverse}>
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <div className="mt-16 grid gap-12 lg:grid-cols-12">
        <label className="block lg:col-span-5" data-reveal>
          <span className="text-sm text-muted">{copy.amount}</span>
          <output className="num mt-2 block text-[clamp(3rem,7vw,5.5rem)]!">{inr(STOPS[at])}</output>
          <input
            type="range"
            min={0}
            max={STOPS.length - 1}
            value={at}
            onChange={(e) => setAt(Number(e.target.value))}
            aria-valuetext={inr(STOPS[at])}
            className="mt-8 w-full accent-accent"
          />
          <span className="mt-2 flex justify-between text-xs text-muted tabular-nums">
            <span>{inr(STOPS[0])}</span>
            <span>{inr(STOPS.at(-1))}</span>
          </span>
        </label>
        <dl className="lg:col-span-7" data-reveal>
          <Row label={copy.approve} value={paise <= D.aadhaarAbove ? copy.pin : copy.otp} />
          <Row label={copy.bill} value={paise <= D.esignAbove ? copy.billPin : copy.billEsign} />
          <Row label={copy.fee} value={`${inr(feeOf(paise) / 100)} · ${copy.feeNote}`} />
        </dl>
      </div>
      <ul className="mt-12 grid gap-2 text-sm text-muted">
        <li>{copy.basic(inr(D.basicLimit / 100))}</li>
        <li>{copy.device}</li>
      </ul>
    </Section>
  );
}
