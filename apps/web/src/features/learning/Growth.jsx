// Intern → Progress (points, streak, badges, the leaderboard) and Profile (the public portfolio, the referral
// code, the college, the talent pool), and the mentor box on the Programme page.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {StatsRow} from '../../components/ui/Blocks';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {Tag} from '../../components/ui/Tag';
import {internGrowth as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';

function Problem({text}) {
  return text ? (
    <p role="alert" className="mt-3 text-sm">
      ⚠ {text}
    </p>
  ) : null;
}

export function Progress() {
  const standing = useApi('/learning/me/standing');
  const [track, setTrack] = useState('');
  const board = useApi(`/learning/leaderboard?track=${encodeURIComponent(track)}`);
  const s = standing.data;
  const p = copy.progress;
  return (
    <>
      <DashSection n={1} id="standing" label={p.points} title={p.badges}>
        {s && (
          <>
            <StatsRow
              compact
              stats={[
                {label: p.points, value: String(s.points)},
                {label: p.streak, value: String(s.streak.current)},
                {label: p.best, value: String(s.streak.best)},
              ]}
            />
            <ul className="mt-6 flex flex-wrap gap-2">
              {s.badges.length === 0 && <li className="text-sm text-muted">{p.noBadges}</li>}
              {s.badges.map((b) => (
                <li key={b.id}>
                  <Tag tone="accent">{b.name}</Tag>
                </li>
              ))}
            </ul>
          </>
        )}
      </DashSection>
      <DashSection n={2} id="board" label={p.board} title={p.board}>
        <div className="max-w-xs">
          <Field label={p.boardTrack} value={track} maxLength={40} onChange={(e) => setTrack(e.target.value.trim())} />
        </div>
        <ol className="mt-6 border-t border-rule">
          {board.data?.map((r) => (
            <li
              key={`${r.rank}-${r.name}`}
              className={`flex items-center justify-between gap-3 border-b border-rule py-3 ${r.me ? 'font-medium' : ''}`}
            >
              <span>
                <span className="mr-3 tabular-nums text-muted">{r.rank}</span>
                {r.name}
                {r.me && <span className="text-muted"> · {p.you}</span>}
              </span>
              <span className="tabular-nums">{r.points}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-muted">{p.boardNote}</p>
      </DashSection>
    </>
  );
}

const EMPTY = {handle: '', public: false, fullName: '', headline: '', about: '', skills: [], projects: []};

function PortfolioForm() {
  const mine = useApi('/learning/me/portfolio');
  const [f, setF] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const p = copy.profile;
  if (mine.loading) return null;
  const v = f ?? {...EMPTY, ...(mine.data ?? {})};
  const set = (k) => (e) => setF({...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value});
  const setProject = (i, k) => (e) =>
    setF({...v, projects: v.projects.map((x, j) => (j === i ? {...x, [k]: e.target.value} : x))});
  const save = async (e) => {
    e.preventDefault();
    setError('');
    setSaved(false);
    try {
      const skills =
        typeof v.skills === 'string'
          ? v.skills
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean)
          : v.skills;
      setF(await api('/learning/me/portfolio', {method: 'PUT', body: {...v, skills}}));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <Field label={p.handle} required maxLength={30} value={v.handle} onChange={set('handle')} />
      <Field label={p.fullName} required maxLength={80} value={v.fullName} onChange={set('fullName')} />
      <div className="sm:col-span-2">
        <Field label={p.headline} maxLength={120} value={v.headline} onChange={set('headline')} />
      </div>
      <div className="sm:col-span-2">
        <TextArea label={p.about} required={false} rows={4} maxLength={1500} value={v.about} onChange={set('about')} />
      </div>
      <div className="sm:col-span-2">
        <Field
          label={p.skills}
          value={Array.isArray(v.skills) ? v.skills.join(', ') : v.skills}
          onChange={set('skills')}
        />
      </div>
      <fieldset className="space-y-3 sm:col-span-2">
        <legend className="text-sm font-medium">{p.projects}</legend>
        {v.projects.map((x, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-2">
            <Field label={p.projectTitle} maxLength={80} value={x.title} onChange={setProject(i, 'title')} />
            <Field label={p.projectLink} type="url" maxLength={300} value={x.link} onChange={setProject(i, 'link')} />
          </div>
        ))}
        {v.projects.length < 8 && (
          <button
            type="button"
            onClick={() => setF({...v, projects: [...v.projects, {title: '', link: '', about: ''}]})}
            className="text-sm underline underline-offset-4"
          >
            {p.addProject}
          </button>
        )}
      </fieldset>
      <label className="flex items-center gap-3 text-sm sm:col-span-2">
        <input type="checkbox" className="size-4" checked={v.public} onChange={set('public')} />
        {p.public}
      </label>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <Button type="submit" icon={null}>
          {p.save}
        </Button>
        {v.public && v.handle && (saved || mine.data?.public) && (
          <Link to={`/intern/u/${v.handle}`} className="text-sm underline underline-offset-4">
            {p.open}
          </Link>
        )}
      </div>
      <Problem text={error} />
    </form>
  );
}

function Referral() {
  const r = useApi('/learning/me/referral');
  const p = copy.profile;
  if (!r.data) return null;
  return (
    <div>
      <p className="display text-3xl tabular-nums">{r.data.code}</p>
      <p className="body mt-3">{p.referralBody(r.data.credit ? inr(r.data.credit / 100) : '')}</p>
      <p className="mt-2 text-sm text-muted">{p.friends(r.data.friends)}</p>
    </div>
  );
}

function CollegeJoin() {
  const mine = useApi('/learning/me/college');
  const [code, setCode] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [error, setError] = useState('');
  const p = copy.profile;
  const run = async (method, body) => {
    setError('');
    try {
      await api('/learning/me/college', {method, body});
      mine.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  if (mine.loading) return null;
  return mine.data ? (
    <div>
      <p className="text-lg">
        {mine.data.name} · {mine.data.city}
      </p>
      <button onClick={() => run('DELETE')} className="mt-3 text-sm underline underline-offset-4">
        {p.leave}
      </button>
      <Problem text={error} />
    </div>
  ) : (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run('POST', {code, rollNo});
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <div className="w-40">
        <Field label={p.code} maxLength={12} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      </div>
      <div className="w-48">
        <Field label={p.rollNo} maxLength={30} value={rollNo} onChange={(e) => setRollNo(e.target.value)} />
      </div>
      <Button type="submit" icon={null}>
        {p.join}
      </Button>
      <Problem text={error} />
    </form>
  );
}

function Talent() {
  const m = useApi('/learning/me/mentor');
  const [error, setError] = useState('');
  const on = Boolean(m.data?.talent?.open);
  const flip = async () => {
    setError('');
    try {
      await api('/learning/me/talent', {method: 'PUT', body: {open: !on}});
      m.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div>
      <label className="flex items-center gap-3">
        <input type="checkbox" className="size-4" checked={on} onChange={flip} />
        {copy.profile.talent}
      </label>
      <Problem text={error} />
    </div>
  );
}

export function Profile() {
  const p = copy.profile;
  return (
    <>
      <DashSection n={1} id="portfolio" label={p.portfolio} title={p.portfolio}>
        <PortfolioForm />
      </DashSection>
      <DashSection n={2} id="talent" label={p.talent} title={p.talent}>
        <p className="body mb-6">{p.talentBody}</p>
        <Talent />
      </DashSection>
      <DashSection n={3} id="referral" label={p.referral} title={p.referral}>
        <Referral />
      </DashSection>
      <DashSection n={4} id="college" label={p.college} title={p.college}>
        <p className="body mb-6">{p.collegeBody}</p>
        <CollegeJoin />
      </DashSection>
    </>
  );
}

/** The mentor and their check-ins, on the Programme page. */
export function MentorBox() {
  const m = useApi('/learning/me/mentor');
  const c = copy.mentor;
  if (!m.data) return null;
  return (
    <div className="max-w-3xl rounded-[22px] border border-rule p-6 md:p-8" data-reveal>
      <p className="eyebrow">{c.label}</p>
      {m.data.mentor ? <p className="mt-4 text-lg">{m.data.mentor.name}</p> : <p className="body mt-4">{c.none}</p>}
      {m.data.checkIns.length > 0 && (
        <ul className="mt-6 border-t border-rule text-sm">
          {m.data.checkIns.map((x) => (
            <li key={x._id} className="border-b border-rule py-3">
              <p className="flex flex-wrap items-center gap-3">
                <span>{formatDate(x.at)}</span>
                <Tag tone={x.status === 'planned' ? 'accent' : 'rule'}>{x.status}</Tag>
                {x.status === 'planned' && x.link && (
                  <a href={x.link} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                    {c.join}
                  </a>
                )}
              </p>
              {x.notes && <p className="mt-2 whitespace-pre-wrap text-muted">{x.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
