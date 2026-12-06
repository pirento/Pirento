// Above every Black books page for a professional: whose books are open, a picker of their clients, and the way back
// to their own. Shows nothing to someone who is not an approved professional and is working on their own books.
import {blackPro} from '../../../data/site';
import {useApi} from '../../../lib/api/useApi';
import {Select} from '../books/ui';
import {useWorkingOn, workOn} from './working';

const copy = blackPro.bar;

export function ClientBar() {
  const working = useWorkingOn();
  const me = useApi('/black/pro/me');
  const clients = me.data?.pro?.status === 'approved' ? me.data.clients : null;
  // Access ended elsewhere (or the professional was paused): go back to one's own books.
  const gone = working && me.data && !clients?.some((c) => c._id === working.id);
  if (!clients && !working) return null;
  return (
    <div className="mb-8 space-y-2 rounded-[18px] border border-rule p-4">
      {gone ? (
        <p className="text-sm">
          {copy.gone}{' '}
          <button type="button" className="underline underline-offset-4" onClick={() => workOn(null)}>
            {copy.own}
          </button>
        </p>
      ) : (
        <>
          {working && <p className="font-medium break-words">{copy.working(working.name)}</p>}
          {clients && (
            <div className="max-w-sm">
              <Select
                label={copy.pick}
                value={working?.id ?? ''}
                onChange={(e) => workOn(clients.find((c) => c._id === e.target.value) ?? null)}
              >
                <option value="">{copy.self}</option>
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {working && <p className="text-xs text-muted">{copy.charged}</p>}
        </>
      )}
    </div>
  );
}
