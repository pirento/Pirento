// Pirento Intern dashboard: an overview, lessons, the final exams with every attempt, certificates, openings,
// the applicant's internships, and the company page for those who hire.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Award, BookOpen, Briefcase, Check, Copy, GraduationCap, Megaphone} from 'lucide-react';
import {StatsRow} from '../../components/ui/Blocks';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Tag} from '../../components/ui/Tag';
import {appDashboards, internGrowth as growth} from '../../data/site';
import {linkedInUrl} from '@pirento/shared';
import {MentorBox, Profile, Progress} from './Growth';
import {JobAlerts} from './JobAlerts';
import {CollegeDesk} from './CollegeDesk';
import {useSignedIn} from '../auth/useSignedIn';
import {AppFrame} from '../products/AppFrame';
import {Exam} from './Exam';
import {Openings} from './Openings';
import {Company} from './Company';
import {Internships} from './Internships';
import {Learn} from './Learn';
import {MockInterview} from './MockInterview';
import {Programme} from './Programme';
import {Classes, PaidWork, Tasks} from './ProgramWork';
import {StartForm} from './StartForm';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';
import {usePageMeta} from '../../lib/page';

const copy = appDashboards.intern;
const verifyUrl = (code) => `${window.location.origin}/verify/${code}`;

function CertificateCard({c}) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl(c.code));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the link is one click away on the certificate itself.
    }
  };
  return (
    <li className="flex flex-col rounded-[18px] border border-rule p-6" data-reveal>
      <Award aria-hidden className="size-6" />
      <span className="mt-5 block text-lg font-medium">{c.trackName}</span>
      <span className="text-sm text-muted">
        {c.code} · {c.percent}% · {formatDate(c.issuedAt)}
      </span>
      <span className="mt-6 flex flex-wrap gap-3">
        <Link to={`/verify/${c.code}`} className="text-sm underline underline-offset-4">
          View certificate
        </Link>
        <a href={linkedInUrl(c)} target="_blank" rel="noreferrer" className="text-sm underline underline-offset-4">
          {growth.linkedIn}
        </a>
        <button
          type="button"
          onClick={share}
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
        >
          {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
          {copied ? 'Link copied' : 'Copy verify link'}
        </button>
      </span>
    </li>
  );
}

function NextLink({to, icon: Icon, title, body}) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-4 border-b border-rule py-4 hover:border-ink" data-reveal>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-rule">
          <Icon aria-hidden className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block font-medium">{title}</span>
          <span className="text-sm text-muted">{body}</span>
        </span>
      </Link>
    </li>
  );
}

export function Intern({product, section}) {
  const {redirect, user} = useSignedIn();
  const tracks = useApi('/learning/tracks');
  const me = useApi(user ? '/learning/me' : null);
  const openings = useApi('/learning/openings');
  const mine = useApi(user ? '/learning/openings/mine' : null);
  const apps = useApi(user && ['overview', 'internships'].includes(section) ? '/learning/applications/mine' : null);
  const employer = useApi(user && section === 'company' ? '/learning/employers/me' : null);
  const [exam, setExam] = useState(null);
  const [result, setResult] = useState(null);
  usePageMeta({title: `Pirento Intern · ${section === 'overview' ? 'Dashboard' : section}`});
  if (redirect) return redirect;

  const certs = me.data?.certificates ?? [];
  const attempts = me.data?.attempts ?? [];
  const nameOf = (slug) => tracks.data?.find((t) => t.slug === slug)?.name ?? slug;
  const best = attempts.reduce((m, a) => Math.max(m, a.percent ?? 0), 0);
  const titleOf = (id) => openings.data?.find((o) => o._id === id)?.title ?? 'A closed opening';
  const frame = {product, section, ready: Boolean(me.data)};
  // Tracks can differ (admin sets each one), so the facts show a range when they do.
  const range = (k, unit = '') => {
    const v = [...new Set(tracks.data?.map((t) => t[k]))].sort((a, b) => a - b);
    return v.length ? (v.length > 1 ? `${v[0]}–${v.at(-1)}${unit}` : `${v[0]}${unit}`) : '—';
  };

  if (section === 'progress') {
    return (
      <AppFrame {...frame} title={growth.progress.title} intro={growth.progress.intro}>
        <Progress />
      </AppFrame>
    );
  }

  if (section === 'profile') {
    return (
      <AppFrame {...frame} title={growth.profile.title} intro={growth.profile.intro}>
        <Profile />
      </AppFrame>
    );
  }

  if (section === 'college') {
    return (
      <AppFrame {...frame} title={growth.college.title} intro={growth.college.intro}>
        <CollegeDesk />
      </AppFrame>
    );
  }

  if (section === 'programme') {
    return (
      <AppFrame {...frame} title={copy.programme.title} intro={copy.intro}>
        <Programme tracks={tracks.data} />
        <MentorBox />
      </AppFrame>
    );
  }

  if (section === 'tasks') {
    return (
      <AppFrame {...frame} title={copy.tasks.title}>
        <Tasks />
      </AppFrame>
    );
  }

  if (section === 'classes') {
    return (
      <AppFrame {...frame} title={copy.classes.title}>
        <Classes />
      </AppFrame>
    );
  }

  if (section === 'work') {
    return (
      <AppFrame {...frame} title={copy.work.title}>
        <PaidWork />
      </AppFrame>
    );
  }

  if (section === 'learn') {
    return (
      <AppFrame {...frame} title={copy.learn.title} intro={copy.intro}>
        <Learn tracks={tracks.data} />
        <DashSection n={1} id="interview" label="Pirento AI" title="Practise / an interview.">
          <MockInterview tracks={tracks.data} />
        </DashSection>
      </AppFrame>
    );
  }

  if (section === 'internships') {
    return (
      <AppFrame {...frame} title={copy.internships.title}>
        <Internships apps={apps} />
      </AppFrame>
    );
  }

  if (section === 'company') {
    return (
      <AppFrame {...frame} ready={!employer.loading} title={copy.company.title}>
        <Company me={employer} />
      </AppFrame>
    );
  }

  if (section === 'exams') {
    return (
      <AppFrame {...frame} title={copy.exams.title} intro={copy.intro}>
        {result ? (
          <div className="max-w-2xl rounded-[22px] border border-accent p-8" data-reveal>
            <Tag tone={result.passed ? 'accent' : 'rule'}>{result.passed ? 'Passed' : 'Not passed'}</Tag>
            <p className="num mt-6">{result.percent}%</p>
            {result.passed ? (
              <p className="body mt-4">
                Your certificate is ready:{' '}
                <Link to={`/verify/${result.certificate.code}`} className="text-ink underline underline-offset-4">
                  {result.certificate.code}
                </Link>
              </p>
            ) : (
              <p className="body mt-4">
                Not enough to pass this time. You can try this track again in 24 hours; the lessons help.
              </p>
            )}
            <Button
              onClick={() => {
                setResult(null);
                me.reload();
              }}
              variant="outline"
              className="mt-8"
            >
              Back to tracks
            </Button>
          </div>
        ) : exam ? (
          <Exam
            exam={exam}
            onDone={(r) => {
              setExam(null);
              setResult(r);
            }}
          />
        ) : (
          <>
            <StatsRow
              compact
              stats={[
                {value: range('questions'), label: 'questions, drawn at random'},
                {value: range('minutes'), label: 'minutes on the clock'},
                {value: range('passPercent', '%'), label: 'to pass'},
                {value: '24h', label: 'before a retake'},
              ]}
            />
            <DashSection n={1} id="start" label={copy.exams.label} title={copy.exams.title}>
              {tracks.data && (
                <StartForm tracks={tracks.data} certified={new Set(certs.map((c) => c.track))} onStart={setExam} />
              )}
            </DashSection>
            <DashSection n={2} id="history" label={copy.exams.history} title="Every score, / kept.">
              {attempts.length === 0 && <p className="text-muted">{copy.exams.noHistory}</p>}
              <ul className="border-t border-rule">
                {attempts.map((a) => (
                  <li
                    key={a._id}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{nameOf(a.track)}</span>
                      <span className="text-sm text-muted">{formatDate(a.startedAt)}</span>
                    </span>
                    {a.submittedAt ? (
                      <span className="flex items-center gap-3">
                        <span className="tabular-nums">{a.percent}%</span>
                        <Tag tone={a.passed ? 'accent' : 'rule'}>{a.passed ? 'Passed' : 'Not passed'}</Tag>
                      </span>
                    ) : (
                      <Tag>In progress</Tag>
                    )}
                  </li>
                ))}
              </ul>
            </DashSection>
          </>
        )}
      </AppFrame>
    );
  }

  if (section === 'certificates') {
    return (
      <AppFrame {...frame} title={copy.certificates.title}>
        {me.data && certs.length === 0 && (
          <p className="text-muted">
            {copy.certificates.empty}{' '}
            <Link to="/intern/dashboard/exams" className="underline underline-offset-4">
              Take an exam
            </Link>
          </p>
        )}
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {certs.map((c) => (
            <CertificateCard key={c.code} c={c} />
          ))}
        </ul>
      </AppFrame>
    );
  }

  if (section === 'openings') {
    return (
      <AppFrame {...frame} title={copy.openings.title}>
        <DashSection n={1} id="open" label={copy.openings.label} title="Posted by Pirento / and companies.">
          {openings.data?.length === 0 && <p className="text-muted">No openings right now.</p>}
          <Openings bare />
        </DashSection>
        <DashSection n={3} id="alerts" label={growth.alerts.title} title={growth.alerts.title}>
          <JobAlerts tracks={tracks.data} />
        </DashSection>
        <DashSection n={2} id="mine" label={copy.openings.mine} title="Where you / applied.">
          {mine.data?.length === 0 && <p className="text-muted">{copy.openings.noMine}</p>}
          <ul className="border-t border-rule">
            {mine.data?.map((a) => (
              <li key={a._id} className="flex items-center justify-between gap-4 border-b border-rule py-4">
                <span className="min-w-0 truncate font-medium">{titleOf(a.openingId)}</span>
                <Tag tone={a.status === 'shortlisted' ? 'accent' : 'rule'}>{copy.applicationStatus[a.status]}</Tag>
              </li>
            ))}
          </ul>
        </DashSection>
      </AppFrame>
    );
  }

  // Overview
  const waiting =
    apps.data?.filter(
      (a) =>
        a.status === 'offered' || (a.status === 'accepted' && a.tasks.some((t) => ['open', 'redo'].includes(t.status))),
    ).length ?? 0;
  const openCount = openings.data?.filter((o) => !mine.data?.some((a) => a.openingId === o._id)).length ?? 0;
  return (
    <AppFrame {...frame} title={copy.hello} intro={copy.intro}>
      <DashSection n={1} id="glance" label={copy.glance.label} title={copy.glance.title}>
        <StatsRow
          compact
          stats={[
            {label: 'Certificates', value: me.data ? String(certs.length) : '—'},
            {label: 'Exams taken', value: me.data ? String(attempts.filter((a) => a.submittedAt).length) : '—'},
            {label: 'Best score', value: me.data ? (attempts.length ? `${best}%` : '—') : '—'},
            {label: 'Applications', value: mine.data ? String(mine.data.length) : '—'},
          ]}
        />
      </DashSection>
      <DashSection n={2} id="next" label={copy.next.label} title={copy.next.title}>
        <ul className="border-t border-rule">
          {waiting > 0 && (
            <NextLink
              to="/intern/dashboard/internships"
              icon={Briefcase}
              title={`${waiting} thing${waiting === 1 ? '' : 's'} waiting on you`}
              body="An offer to answer or a task to send."
            />
          )}
          <NextLink
            to="/intern/dashboard/programme"
            icon={Briefcase}
            title="The 3 to 12-month programme"
            body="Live classes, AI-set tasks, paid work across Pirento, and a graded certificate."
          />
          <NextLink
            to="/intern/dashboard/learn"
            icon={BookOpen}
            title="Read the lessons"
            body="Short lessons with practice questions, before the exam."
          />
          <NextLink
            to="/intern/dashboard/exams"
            icon={GraduationCap}
            title={certs.length ? 'Take another track' : 'Take your first exam'}
            body="Questions drawn at random, on the clock; pass for a certificate."
          />
          {certs[0] && (
            <NextLink
              to="/intern/dashboard/certificates"
              icon={Award}
              title="Share your certificate"
              body={`${certs[0].trackName} · anyone can check it on its verify page.`}
            />
          )}
          {openCount > 0 && (
            <NextLink
              to="/intern/dashboard/openings"
              icon={Megaphone}
              title={`${openCount} opening${openCount === 1 ? '' : 's'} to apply for`}
              body="Internships and jobs from Pirento and approved companies."
            />
          )}
        </ul>
      </DashSection>
    </AppFrame>
  );
}
