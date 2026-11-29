// Onboarding for Pirento Capital for Business, as with Bharat ID for Business: a request (company details), the
// team's approval, the live review (the owner's issued Bharat ID and the details again), then live. Shown until
// the business is approved, and again with the team's reason after a rejection or a pause.
import {Button} from '../../../components/ui/Button';
import {DashSection} from '../../../components/ui/DashSection';
import {capitalBusiness} from '../../../data/site';
import {StatusTag} from '../parts';
import {CompanyForm} from './CompanyForm';

const copy = capitalBusiness.onboarding;

/** The step a business is on: 0 request, 1 waiting for approval, 2 live review, 3 live. */
function stepOf(m) {
  if (!m) return 0;
  if (m.status === 'rejected') return m.invitedAt ? 2 : 0;
  return {requested: 1, invited: 2, live_review: 2, approved: 3, paused: 3}[m.status];
}

export function Onboarding({data, reload}) {
  const {owner, merchant: m} = data;
  const at = stepOf(m);
  const live = at === 2;
  const note = {
    requested: copy.requested,
    invited: copy.invited,
    live_review: copy.liveReview,
    rejected: copy.rejected(m?.reason),
    paused: copy.paused(m?.reason),
  }[m?.status];
  return (
    <>
      <ol className="grid gap-px overflow-hidden rounded-[22px] border border-rule bg-rule sm:grid-cols-2 xl:grid-cols-4">
        {copy.steps.map((s, i) => (
          <li
            key={s.id}
            aria-current={i === at ? 'step' : undefined}
            className={`p-6 ${i === at ? 'bg-stone' : 'bg-paper'}`}
          >
            <p className="eyebrow">
              {String(i + 1).padStart(2, '0')} · {i < at ? 'Done' : i === at ? 'Now' : 'Next'}
            </p>
            <p className="mt-4 font-medium">{s.title}</p>
            <p className="mt-2 text-sm text-muted">{s.body}</p>
          </li>
        ))}
      </ol>

      {note && (
        <p
          className={`body flex flex-wrap items-center gap-3 ${['rejected', 'paused'].includes(m.status) ? 'rounded-[22px] border border-ink p-6' : ''}`}
        >
          <StatusTag status={m.status} /> {note}
        </p>
      )}

      {/* The live review needs the owner's own issued Bharat ID. */}
      {live && owner.idStatus !== 'approved' && (
        <div className="max-w-2xl rounded-[22px] border border-rule p-6 md:p-8" data-reveal>
          <p className="body">{owner.idStatus === 'suspended' ? copy.idSuspended : copy.needId}</p>
          <Button to="/bharat-id/dashboard" variant="accent" className="mt-6">
            {copy.getId}
          </Button>
        </div>
      )}
      {live && owner.idStatus === 'approved' && (
        <p className="body flex flex-wrap items-center gap-3">
          <StatusTag status="verified" /> {owner.name} · {copy.idDone(owner.bharatId)}
        </p>
      )}

      {at < 3 && !(live && owner.idStatus !== 'approved') && (
        <DashSection n={1} id="details" label={copy.form.label} title={copy.form.title}>
          <CompanyForm
            key={m?.updatedAt ?? 'new'}
            merchant={m}
            onSent={reload}
            submitLabel={
              !m || (m.status === 'rejected' && !m.invitedAt)
                ? copy.send
                : live && m.status === 'invited'
                  ? copy.goLive
                  : copy.resend
            }
          />
        </DashSection>
      )}
    </>
  );
}
