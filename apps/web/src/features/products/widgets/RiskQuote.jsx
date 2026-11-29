// Pirento Capital: what a shop sees before giving udhar, right in the hero. An example customer, never a real one.
import {useState} from 'react';
import {RISK_STAGES, safeFor, stageName} from '@pirento/shared';
import {inr} from '../../../lib/format';
import {WidgetCard} from './Card';

// The example: a customer at stage 2 with ₹10,000 safe to give.
const EXAMPLE = {stage: 2, limit: 1_000_000, used: 0};

export function RiskQuote() {
  const [rupees, setRupees] = useState(3000);
  const q = safeFor(EXAMPLE, rupees * 100);
  return (
    <WidgetCard label="What a shop sees · example">
      <p className="mt-5 text-xl font-medium">R*** K***</p>
      <p className="text-sm text-muted">+91 ••••• 43210 · KYC done · safe up to {inr(EXAMPLE.limit / 100)}</p>
      <label className="mt-6 block text-sm">
        <span className="flex justify-between text-muted">
          Udhar to give
          <span className="text-ink tabular-nums">{inr(rupees)}</span>
        </span>
        <input
          type="range"
          min={500}
          max={12000}
          step={500}
          value={rupees}
          onChange={(e) => setRupees(Number(e.target.value))}
          className="mt-2 w-full accent-current"
        />
      </label>
      <ol className="mt-6 grid grid-cols-5 gap-1.5" aria-label={`Risk stage ${q.stage} of 5`}>
        {RISK_STAGES.map((s) => (
          <li key={s.stage} className={`h-2.5 rounded-full ${s.stage === q.stage ? 'bg-ink' : 'bg-rule'}`} />
        ))}
      </ol>
      <p className="mt-4 border-t border-rule pt-4" aria-live="polite">
        <span className="num text-3xl!">Stage {q.stage}</span>
        <span className="block text-sm text-muted">{q.ok ? stageName(q.stage) : 'More than is safe to give'}</span>
      </p>
      <p className="mt-4 text-xs text-muted">
        An example. The real profile shows after the customer reads out the OTP sent to them.
      </p>
    </WidgetCard>
  );
}
