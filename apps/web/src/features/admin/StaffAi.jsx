// Pirento AI as a second pair of eyes on one piece of the team's work (a Bharat ID application, an unpaid bill, a
// Vault case, a company asking to join): a short summary and points to check. It never decides.
import {useState} from 'react';
import {Sparkles} from 'lucide-react';
import {aiActions} from '../../data/site';
import {api} from '../../lib/api/client';

export function StaffAi({path}) {
  const [out, setOut] = useState(null);
  const [state, setState] = useState('');
  const run = async () => {
    setState('…');
    try {
      setOut(await api(path, {method: 'POST'}));
      setState('');
    } catch (err) {
      setState(`⚠ ${err.message}`);
    }
  };
  return (
    <div className="rounded-[14px] border border-rule p-4 text-sm">
      {!out ? (
        <button type="button" onClick={run} className="inline-flex items-center gap-2 underline underline-offset-4">
          <Sparkles aria-hidden className="size-4" />
          {aiActions.staff.button}
        </button>
      ) : (
        <>
          <p>{out.summary}</p>
          {out.points?.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {out.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted">{aiActions.staff.note}</p>
        </>
      )}
      {state && <p role="status">{state}</p>}
    </div>
  );
}
