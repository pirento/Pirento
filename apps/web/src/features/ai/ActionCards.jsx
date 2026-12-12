// Cards Pirento AI offered with an answer: nothing happens until the person presses Confirm, and then it is their
// own signed-in call (checkout, a job alert, freezing their Bharat ID). The AI never acts for them.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {aiActions as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {inr} from '../../lib/format';
import {useRollout} from '../../lib/rollout';

function Card({a, onNavigate}) {
  const [state, setState] = useState('');
  const run = async (fn) => {
    setState('…');
    try {
      await fn();
      setState(copy.done);
    } catch (err) {
      setState(`⚠ ${err.message}`);
    }
  };
  let title;
  let button;
  if (a.type === 'book_service') {
    title = copy.book(a.name, inr(a.price));
    button = (
      <Button to={`/checkout/${a.slug}`} onClick={onNavigate} variant="accent">
        {copy.bookButton}
      </Button>
    );
  } else if (a.type === 'job_alert') {
    title = copy.alert([a.track, a.mode, a.keyword && `“${a.keyword}”`].filter(Boolean).join(' · '));
    button = (
      <Button
        variant="accent"
        icon={null}
        onClick={() =>
          run(() => api('/learning/alerts', {method: 'POST', body: {track: a.track, mode: a.mode, keyword: a.keyword}}))
        }
      >
        {copy.confirm}
      </Button>
    );
  } else if (a.type === 'freeze_bharat_id') {
    title = copy.freeze;
    button = (
      <Button
        variant="accent"
        icon={null}
        onClick={() => window.confirm(copy.freezeSure) && run(() => api('/identity/freeze', {method: 'POST'}))}
      >
        {copy.freezeButton}
      </Button>
    );
  } else return null;
  return (
    <li className="rounded-[14px] border border-rule bg-paper p-4 text-sm">
      <p>{title}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {state === copy.done ? <span role="status">{state}</span> : button}
        {state && state !== copy.done && <span role="status">{state}</span>}
      </div>
    </li>
  );
}

export function ActionCards({actions, onNavigate}) {
  const open = useRollout('ai-actions');
  if (!open || !actions?.length) return null;
  return (
    <ul className="mt-3 max-w-[85%] space-y-2" aria-label={copy.label}>
      {actions.map((a, i) => (
        <Card key={i} a={a} onNavigate={onNavigate} />
      ))}
    </ul>
  );
}
