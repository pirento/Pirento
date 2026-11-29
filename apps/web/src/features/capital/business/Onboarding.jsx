// Onboarding for Pirento Capital for Business: the owner's Bharat ID, the company details, the team's approval.
// Shown until the business is approved, and again (with its reason) after a rejection or a pause.
import {DashSection} from '../../../components/ui/DashSection';
import {Button} from '../../../components/ui/Button';
import {capitalBusiness} from '../../../data/site';
import {StatusTag} from '../parts';
import {CompanyForm} from './CompanyForm';

const copy = capitalBusiness.onboarding;

/** Which step the business is on: 0 the Bharat ID, 1 the details, 2 the review, 3 live. */
const stepOf = (owner, m) =>
  owner.idStatus !== 'approved' ? 0 : !m || m.status === 'rejected' ? 1 : m.status === 'approved' ? 3 : 2;

export function Onboarding({data, reload}) {
  const {owner, merchant: m} = data;
  const at = stepOf(owner, m);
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

      {at === 0 && (
        <div className="max-w-2xl rounded-[22px] border border-rule p-6 md:p-8" data-reveal>
          <p className="body">{owner.idStatus === 'suspended' ? copy.idSuspended : copy.steps[0].body}</p>
          <Button to="/bharat-id/dashboard" variant="accent" className="mt-6">
            {copy.getId}
          </Button>
        </div>
      )}

      {at > 0 && (
        <p className="body flex flex-wrap items-center gap-3">
          <StatusTag status="verified" /> {owner.name} · {copy.idDone(owner.bharatId)}
        </p>
      )}

      {m?.status === 'paused' && <p className="body rounded-[22px] border border-ink p-6">⚠ {copy.paused(m.reason)}</p>}
      {m?.status === 'rejected' && (
        <p className="body rounded-[22px] border border-ink p-6">⚠ {copy.rejected(m.reason)}</p>
      )}
      {m?.status === 'requested' && (
        <p className="body flex flex-wrap items-center gap-3">
          <StatusTag status="requested" /> {copy.review}
        </p>
      )}

      {at > 0 && ['requested', 'rejected', undefined].includes(m?.status) && (
        <DashSection n={1} id="details" label={copy.form.label} title={copy.form.title}>
          <CompanyForm key={m?.updatedAt ?? 'new'} merchant={m} onSent={reload} />
        </DashSection>
      )}
    </>
  );
}
