// Intern → Company: the talent pool. Interns who chose to be found, with what companies may see, and an invite to
// apply to one of the company's open openings.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Field} from '../../components/ui/Field';
import {internGrowth} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';

const copy = internGrowth.talent;

export function TalentPool() {
  const [track, setTrack] = useState('');
  const pool = useApi(`/learning/employer/talent?track=${encodeURIComponent(track)}`);
  const openings = useApi('/learning/employer/openings');
  const [opening, setOpening] = useState('');
  const [done, setDone] = useState({});
  const open = (openings.data ?? []).filter((o) => o.open);
  const invite = async (id) => {
    try {
      await api(`/learning/employer/talent/${id}/invite`, {method: 'POST', body: {openingId: opening || open[0]?._id}});
      setDone((d) => ({...d, [id]: copy.invited}));
    } catch (err) {
      setDone((d) => ({...d, [id]: `⚠ ${err.message}`}));
    }
  };
  return (
    <div className="space-y-6">
      <p className="body">{copy.intro}</p>
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-48">
          <Field label={copy.track} maxLength={40} value={track} onChange={(e) => setTrack(e.target.value.trim())} />
        </div>
        {open.length > 1 && (
          <select
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            className="rounded-[14px] border border-rule bg-paper px-4 py-3"
            aria-label="Opening to invite to"
          >
            {open.map((o) => (
              <option key={o._id} value={o._id}>
                {o.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {pool.data?.length === 0 && <p className="text-muted">{copy.empty}</p>}
      <ul className="border-t border-rule text-sm">
        {pool.data?.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4">
            <span className="min-w-0">
              <span className="font-medium">{p.name}</span>
              <span className="text-muted">
                {' '}
                ·{' '}
                {[
                  p.track,
                  p.grade && `grade ${p.grade}`,
                  `${p.certificates} certificates`,
                  p.rating && `★ ${p.rating.average}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {p.skills.length > 0 && <span className="block text-muted">{p.skills.join(', ')}</span>}
            </span>
            <span className="flex items-center gap-4">
              {p.portfolio && (
                <Link to={`/intern/u/${p.portfolio}`} className="underline underline-offset-4">
                  {copy.page}
                </Link>
              )}
              {done[p.id] ? (
                <span role="status">{done[p.id]}</span>
              ) : (
                <button onClick={() => invite(p.id)} disabled={!open.length} className="underline underline-offset-4">
                  {copy.invite}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
