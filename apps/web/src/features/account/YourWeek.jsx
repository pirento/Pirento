// Pirento AI's weekly note on the Pirento dashboard: the latest one from the bell, or a switch to turn it on.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Sparkles} from 'lucide-react';
import {dashboard} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';

const copy = dashboard.week;

export function YourWeek() {
  const weekly = useApi('/ai/me/weekly');
  const notes = useApi('/auth/me/notices?event=ai.weekly');
  const [busy, setBusy] = useState(false);
  if (!weekly.data) return null;
  const last = notes.data?.items?.[0];
  return (
    <div className="mb-8 rounded-[18px] border border-rule p-5">
      <p className="flex items-center gap-2 text-sm text-muted">
        <Sparkles aria-hidden className="size-4" /> {copy.label}
        {last && ` · ${formatDate(last.createdAt)}`}
      </p>
      {last ? (
        <>
          <p className="mt-3 font-medium">{last.big}</p>
          <p className="body mt-1 whitespace-pre-line">{last.note}</p>
        </>
      ) : (
        <p className="body mt-3">{weekly.data.on ? copy.on : copy.off}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        {!weekly.data.on && (
          <button
            type="button"
            disabled={busy}
            className="underline underline-offset-4"
            onClick={async () => {
              setBusy(true);
              await api('/ai/me/weekly', {method: 'PUT', body: {...weekly.data, on: true}}).catch(() => {});
              await weekly.reload();
              setBusy(false);
            }}
          >
            {copy.turnOn}
          </button>
        )}
        <Link to="/ai/dashboard" className="text-muted underline underline-offset-4 hover:text-ink">
          {copy.more}
        </Link>
      </div>
    </div>
  );
}
