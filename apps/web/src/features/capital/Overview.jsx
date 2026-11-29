// Capital → Overview: the person's Pirento credit score, risk stage, limit and what is in use, the reasons behind
// them, any default, the next bill, and where CIBIL will come in.
import {Link} from 'react-router-dom';
import {StatsRow} from '../../components/ui/Blocks';
import {DashSection} from '../../components/ui/DashSection';
import {Tag} from '../../components/ui/Tag';
import {appDashboards} from '../../data/site';
import {StageMeter, StatusTag, day, money} from './parts';

const copy = appDashboards.capital.overview;

export function Overview({d}) {
  const p = d.profile;
  const now = new Date();
  const done = {
    id: p.idStatus === 'approved',
    insurance: d.insurance.some((x) => x.status === 'active' && new Date(x.expiresOn) > now),
    agreement: Boolean(d.agreement),
  };
  const ready = copy.ready.steps.map((s) => ({...s, done: done[s.id]}));
  const next = d.bills
    .filter((b) => b.mine && ['open', 'signed', 'collecting', 'defaulted'].includes(b.status))
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))[0];
  const waiting =
    d.entries.filter((e) => e.status === 'pending').length +
    d.loans.filter((l) => l.mine === 'borrowed' && l.status === 'offered').length;
  return (
    <>
      {p.idStatus !== 'approved' && (
        <p className="body rounded-[22px] border border-ink p-6">
          ⚠ {p.idStatus === 'suspended' ? copy.suspended : copy.noId}{' '}
          <Link to="/bharat-id/dashboard" className="underline">
            {copy.toId}
          </Link>
        </p>
      )}
      {!ready.every((r) => r.done) && (
        <section aria-label={copy.ready.label} className="rounded-[22px] border border-rule p-6 md:p-8" data-reveal>
          <p className="eyebrow">{copy.ready.label}</p>
          <h2 className="mt-4 text-[clamp(1.4rem,2.2vw,1.9rem)] leading-[1.1]">
            {copy.ready.title.replace(' / ', ' ')}
          </h2>
          <ol className="mt-6 border-t border-rule">
            {ready.map((r, i) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
                <span>
                  {i + 1}. {r.text}
                </span>
                {r.done ? (
                  <StatusTag status="verified" />
                ) : (
                  <Link to={r.to} className="underline">
                    {copy.ready.open}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      <DashSection n={1} id="credit" label={copy.credit.label} title={copy.credit.title}>
        <StatsRow
          compact
          stats={[
            {value: String(p.score), label: copy.credit.score},
            {value: `${p.stage} / 5`, label: copy.credit.stage},
            {value: money(p.limit), label: copy.credit.limit},
            {value: money(Math.max(0, p.limit - p.used)), label: copy.credit.left},
          ]}
        />
        <div className="mt-8">
          <StageMeter stage={p.stage} />
        </div>
        {p.lastDefault?.billNo && (
          <p role="alert" className="mt-6 rounded-[14px] border border-ink p-4">
            ⚠{' '}
            {p.lastDefault.repaidAt
              ? copy.repaid(p.lastDefault.billNo)
              : copy.unpaid(money(p.lastDefault.amount), p.lastDefault.billNo)}
          </p>
        )}
      </DashSection>
      <DashSection n={2} id="why" label={copy.why.label} title={copy.why.title}>
        <ul className="border-t border-rule">
          {p.factors.map((f) => (
            <li key={f.text} className="flex items-center gap-3 border-b border-rule py-3">
              <span aria-hidden className="w-5 text-center">
                {f.good ? '+' : '−'}
              </span>
              {f.text}
            </li>
          ))}
          <li className="flex flex-wrap items-center gap-3 border-b border-rule py-3 text-muted">
            <span aria-hidden className="w-5 text-center">
              ·
            </span>
            {copy.why.bureau} <Tag>Expected</Tag>
          </li>
        </ul>
        <p className="mt-4 text-sm text-muted">{copy.why.note}</p>
      </DashSection>
      <DashSection n={3} id="next" label={copy.next.label} title={copy.next.title}>
        {waiting > 0 && (
          <p className="body mb-4">
            <Link to="/capital/dashboard/approvals" className="underline">
              {copy.next.waiting(waiting)}
            </Link>
          </p>
        )}
        {next ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-rule p-6">
            <span>
              <span className="block font-medium">
                {next.kind === 'p2p' ? 'P2P' : next.shopName} · #{next.no}
              </span>
              <span className="text-sm text-muted">{copy.next.due(day(next.dueAt))}</span>
            </span>
            <span className="flex items-center gap-3">
              <StatusTag status={next.status} />
              <span className="num text-2xl">{money(next.total)}</span>
              <Link to="/capital/dashboard/bills" className="underline">
                {copy.next.open}
              </Link>
            </span>
          </div>
        ) : (
          <p className="body text-muted">{copy.next.none}</p>
        )}
        <p className="mt-6 text-sm text-muted">
          {copy.next.business}{' '}
          <Link to="/capital/business/dashboard" className="underline">
            {copy.next.businessLink}
          </Link>
          .
        </p>
      </DashSection>
    </>
  );
}
