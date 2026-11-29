// The tokenized profile a shop or lender sees after the OTP: masked details, the stage, what is safe, any default,
// and the stage for the amount they are about to give.
import {safeFor, stageName} from '@pirento/shared';
import {appDashboards} from '../../data/site';
import {StageMeter, day, money} from './parts';

const copy = appDashboards.capital.view;

export function ProfileView({view, amountRupees = 0}) {
  const quote =
    amountRupees > 0 ? safeFor({stage: view.stage, limit: view.safeUpTo, used: 0}, amountRupees * 100) : null;
  return (
    <div className="space-y-6 rounded-[22px] border border-rule p-6 md:p-8" data-reveal>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xl font-medium">{view.name || '—'}</p>
          <p className="mt-1 text-sm text-muted">
            {view.mobile} · Bharat ID {view.bharatId}
            {view.level === 'basic' ? ` · ${copy.basic}` : ''} · {view.kycDone ? copy.kyc : copy.noKyc}
          </p>
          <p className="mt-1 text-sm text-muted">
            {copy.agreement(view.agreementUntil && day(view.agreementUntil))} · {copy.insured(view.insured)}
          </p>
        </div>
        <div className="text-right">
          <p className="num text-3xl">{view.score}</p>
          <p className="text-xs text-muted">{copy.score}</p>
        </div>
      </div>
      {view.warning && (
        <p role="alert" className="rounded-[14px] border border-ink p-4 font-medium">
          ⚠ {view.warning}
        </p>
      )}
      {view.idStatus !== 'approved' && <p className="text-sm">⚠ {copy.notLive}</p>}
      <StageMeter stage={view.stage} />
      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="eyebrow">{copy.safe}</dt>
          <dd className="num mt-2 text-2xl">{money(view.safeUpTo)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{copy.onTime}</dt>
          <dd className="num mt-2 text-2xl">{view.history?.onTime ?? 0}</dd>
        </div>
        <div>
          <dt className="eyebrow">{copy.late}</dt>
          <dd className="num mt-2 text-2xl">{(view.history?.late ?? 0) + (view.history?.defaults ?? 0)}</dd>
        </div>
      </dl>
      {quote && (
        <p className={`rounded-[14px] p-4 ${quote.ok ? 'bg-stone' : 'border border-ink'}`} aria-live="polite">
          {quote.ok
            ? copy.quoteOk(money(amountRupees * 100), quote.stage, stageName(quote.stage))
            : copy.quoteNo(money(view.safeUpTo))}
        </p>
      )}
    </div>
  );
}
