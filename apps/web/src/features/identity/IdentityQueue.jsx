// Staff review of Bharat ID applications: the details, the Digio video KYC files and the signed declaration.
import {useState} from 'react';
import {declarationSigned, formatBharatId, identityChecked} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Tag} from '../../components/ui/Tag';
import {StaffQueue} from '../admin/StaffQueue';
import {SectionSummary} from './SectionSummary';
import {useApi} from '../../lib/api/useApi';
import {ChangeQueue} from './ChangeQueue';
import {DigioFiles} from './DigioFiles';
import {KycVideoPlayer} from './KycVideoPlayer';
import {api} from '../../lib/api/client';
import {formatDate} from '../../lib/format';
import {chip} from '../../components/ui/chip';
import {StaffAi} from '../admin/StaffAi';

function Application({doc, onChange}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mobileChecked, setMobileChecked] = useState(false);
  const legacy = Boolean(doc.kyc?.recordedAt && !doc.digio?.kycId);
  const verified = legacy || (identityChecked(doc) && declarationSigned(doc));
  const refresh = async () => {
    setError('');
    setBusy(true);
    try {
      await api(`/identity/staff/${doc._id}/refresh`, {method: 'POST'});
      onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const send = async (path, body) => {
    setError('');
    try {
      await api(`/identity/staff/${doc._id}${path}`, {method: 'PATCH', body});
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  const decide = (decision) => send('', {decision, reason, mobileChecked});
  // Digio said the Aadhaar's mobile is the application's; otherwise the reviewer checks it and ticks.
  const mobileOk = doc.digio?.mobileMatch === true || doc.aadhaarCheck?.mobileMatch === true;
  const hold = (action) => send('/hold', {action, reason});
  return (
    <details className="border-b border-rule">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 py-5 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-medium">{doc.fullName ?? doc.email}</span>
          <span className="text-sm text-muted">
            {doc.email} · {formatDate(doc.submittedAt ?? doc.createdAt)}
            {doc.status === 'submitted' && ` · waiting ${waited(doc.submittedAt)}`}
            {doc.reviewer && ` · with ${doc.reviewer.email}`}
          </span>
        </span>
        <span className="flex flex-wrap gap-2">
          {doc.status === 'suspended' && <Tag tone="accent">Suspended</Tag>}
          {doc.status === 'frozen' && <Tag tone="rule">Frozen by holder</Tag>}
          <Tag tone={doc.status === 'submitted' ? 'accent' : 'rule'}>
            {doc.bharatId ? formatBharatId(doc.bharatId) : doc.status}
          </Tag>
        </span>
      </summary>
      <div className="space-y-6 pb-8">
        {doc.status === 'submitted' && (
          <button
            type="button"
            onClick={() => send('/take', {take: !doc.reviewer})}
            className="text-sm underline underline-offset-4"
          >
            {doc.reviewer ? 'Give it back' : 'Take it to review'}
          </button>
        )}
        <Flags id={doc._id} />
        {doc.status === 'submitted' && <StaffAi path={`/identity/staff/${doc._id}/ai-review`} />}
        <SectionSummary doc={doc} email={doc.email} declarationPath={`/api/identity/staff/${doc._id}/declaration`} />
        {legacy ? (
          doc.status === 'submitted' && <KycVideoPlayer doc={doc} />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-medium">Video KYC on Digio</p>
              <button type="button" onClick={refresh} disabled={busy} className="text-sm underline underline-offset-4">
                {busy ? 'Asking Digio' : 'Refresh from Digio'}
              </button>
            </div>
            <DigioFiles doc={doc} />
          </div>
        )}
        <p className="text-sm text-muted">
          Email is verified by sign-in. Aadhaar passed its checksum; only its last 4 digits are kept. Digio's video KYC
          checks the person; the declaration is signed with their Aadhaar eSign. Check that the KYC files and the signed
          declaration match the details above.
        </p>
        {doc.assisted && (
          <p className="rounded-[14px] border border-rule p-4 text-sm">
            Started at a shop ({doc.enrolledBy?.email}). Aadhaar OTP check there:{' '}
            {doc.aadhaarCheck?.status ?? 'not done'}. Approving issues a <strong>Basic</strong> Bharat ID unless the
            video KYC is done too; the holder does it later for a Full one, which comes back to the Upgrades tab.
          </p>
        )}
        {doc.level === 'basic' && doc.status === 'approved' && (
          <p className="text-sm">Level: Basic (video KYC pending).</p>
        )}
        {doc.reason && <p className="text-sm">Reason given: {doc.reason}</p>}
        {doc.status === 'suspended' && (
          <p className="text-sm">
            Suspended on {formatDate(doc.suspension?.at)}: {doc.suspension?.reason}
          </p>
        )}
        {(doc.status === 'approved' || doc.status === 'suspended') && (
          <div className="max-w-xl">
            {doc.status === 'approved' && (
              <Field
                label="Reason (needed to suspend)"
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                error={error}
              />
            )}
            {doc.status === 'suspended' && error && (
              <p role="alert" className="text-sm">
                ⚠ {error}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              {doc.status === 'approved' ? (
                <Button onClick={() => hold('suspend')} variant="outline" icon={null}>
                  Suspend this ID
                </Button>
              ) : (
                <Button onClick={() => hold('restore')} icon={null}>
                  Restore this ID
                </Button>
              )}
            </div>
            <p className="mt-3 text-xs text-muted">
              A suspended ID stops working everywhere at once: sign-in, its verify page, business checks, Pirento One
              and Vault. The holder is emailed either way.
            </p>
          </div>
        )}
        {doc.status === 'submitted' && (
          <div className="max-w-xl">
            {!verified && (
              <p className="mb-4 text-sm">
                The video KYC is not finished or the declaration is not signed on Digio yet.
              </p>
            )}
            <Field
              label="Reason (needed to reject)"
              value={reason}
              maxLength={300}
              onChange={(e) => setReason(e.target.value)}
              error={error}
            />
            {(doc.digio?.kycMismatch || doc.aadhaarCheck?.reason) && (
              <p className="mt-4 text-sm">⚠ {doc.digio?.kycMismatch || doc.aadhaarCheck?.reason}</p>
            )}
            {legacy ? null : mobileOk ? (
              <p className="mt-4 text-sm">Digio confirmed: the mobile on the Aadhaar is this application’s mobile.</p>
            ) : (
              <label className="mt-4 flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0"
                  checked={mobileChecked}
                  onChange={(e) => setMobileChecked(e.target.checked)}
                />
                I checked the KYC files: the mobile linked to this Aadhaar is the mobile on the application.
              </label>
            )}
            <div className="mt-4 flex gap-2">
              <Button onClick={() => decide('approve')} icon={null} disabled={!verified}>
                Approve and issue
              </Button>
              <Button onClick={() => decide('reject')} variant="outline" icon={null}>
                Reject
              </Button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}

/** How long an application has waited for review, in hours or days. */
const waited = (at) => {
  const h = Math.max(0, Math.round((Date.now() - new Date(at)) / 3_600_000));
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} days`;
};

export const IdentityQueue = () => (
  <StaffQueue
    path="/identity/staff/queue"
    filters={[
      {label: 'To review', value: 'submitted'},
      {label: 'Mine', value: 'status=submitted&mine=1'},
      {label: 'Approved', value: 'approved'},
      {label: 'Rejected', value: 'rejected'},
      {label: 'Suspended', value: 'suspended'},
      {label: 'Frozen by holder', value: 'frozen'},
    ]}
    render={(d, reload) => <Application key={d._id} doc={d} onChange={reload} />}
  />
);

/** Warning signs (the same PAN, mobile, or Aadhaar ending and birth date on another person's application). */
function Flags({id}) {
  const flags = useApi(`/identity/staff/${id}/flags`);
  if (!flags.data?.length) return null;
  return (
    <ul className="space-y-1 rounded-[14px] border border-accent p-4 text-sm" role="alert">
      {flags.data.map((f) => (
        <li key={f.detail}>
          ⚠ <span className="font-medium">{f.flag}:</span> {f.detail}
        </li>
      ))}
      <li className="text-xs text-muted">Check before deciding; a family can share a mobile.</li>
    </ul>
  );
}

/** One PAN or mobile on more than one person's application, across every application past draft. */
function Signals() {
  const list = useApi('/identity/staff/signals');
  if (list.error) return <p className="mt-8 body">⚠ {list.error.message}</p>;
  if (!list.data) return null;
  return (
    <div className="mt-8 space-y-4">
      <p className="text-sm text-muted">
        Check before acting: a family can share a mobile. Search a Bharat ID to open it.
      </p>
      {list.data.length === 0 && <p className="body">No details shared between people.</p>}
      <ul className="divide-y divide-rule rounded-[18px] border border-rule">
        {list.data.map((g) => (
          <li key={g.signal + g.key} className="px-4 py-4 text-sm">
            <p className="font-medium">
              {g.signal} {g.key}
            </p>
            <p className="mt-1 text-muted">
              {g.applications
                .map((a) => `${a.bharatId ?? `application ${String(a.id).slice(-6)}`} (${a.status})`)
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Basic Bharat IDs whose holder did the video KYC: check the files, then make it Full or send it back. */
function Upgrades() {
  const list = useApi('/identity/staff/upgrades');
  const [note, setNote] = useState('');
  const decide = async (doc, decision) => {
    const reason = decision === 'reject' ? (window.prompt('Why? The holder sees this.') ?? '') : '';
    if (decision === 'reject' && !reason.trim()) return;
    setNote('');
    try {
      const mobileChecked =
        decision === 'approve' &&
        doc.digio?.mobileMatch !== true &&
        window.confirm('Digio did not confirm the Aadhaar’s mobile. Did you check it is the mobile on this Bharat ID?');
      await api(`/identity/staff/${doc._id}/upgrade`, {method: 'PATCH', body: {decision, reason, mobileChecked}});
      list.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <div className="mt-8 space-y-6">
      <p className="text-sm text-muted">
        Bharat IDs started at a shop are issued Basic on an Aadhaar OTP check. When the holder does the video KYC on
        their own phone it comes here; check it matches the person on the ID, then make it Full (same number).
      </p>
      {note && (
        <p role="alert" className="text-sm">
          {note}
        </p>
      )}
      {list.error && <p className="body">⚠ {list.error.message}</p>}
      {list.data?.length === 0 && <p className="body text-muted">No video KYC waits to be checked.</p>}
      <ul className="border-t border-rule">
        {list.data?.map((doc) => (
          <li key={doc._id} className="space-y-4 border-b border-rule py-5">
            <p className="font-medium">
              {doc.fullName} · {doc.bharatId}
            </p>
            <DigioFiles doc={doc} />
            <div className="flex flex-wrap gap-3">
              <Button variant="accent" icon={null} onClick={() => decide(doc, 'approve')}>
                Make it Full
              </Button>
              <Button variant="outline" icon={null} onClick={() => decide(doc, 'reject')}>
                Send back
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The Bharat ID admin page: applications and issued IDs, or the changes holders ask for. */
export function IdentityAdmin() {
  const [view, setView] = useState('applications');
  return (
    <>
      <div role="tablist" aria-label="View" className="mt-8 flex flex-wrap gap-2">
        {[
          ['applications', 'Applications and IDs'],
          ['changes', 'Change requests'],
          ['upgrades', 'Upgrades to Full'],
          ['signals', 'Shared details'],
        ].map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={view === id}
            onClick={() => setView(id)}
            className={chip(view === id)}
          >
            {label}
          </button>
        ))}
      </div>
      {view === 'changes' ? (
        <ChangeQueue />
      ) : view === 'upgrades' ? (
        <Upgrades />
      ) : view === 'signals' ? (
        <Signals />
      ) : (
        <IdentityQueue />
      )}
    </>
  );
}
