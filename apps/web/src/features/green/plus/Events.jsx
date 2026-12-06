// Green → Planting days: days the team plants with volunteers; a person takes a seat (name and mobile for the day)
// or gives it back. Seats are counted on the server by a conditional update.
import {useState} from 'react';
import {osmLink, pointOf} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {greenPlus} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {formatDate} from '../../../lib/format';

const copy = greenPlus.events;

function Seat({event, onDone}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({name: '', phone: ''});
  const [error, setError] = useState('');
  const send = async (fn) => {
    setError('');
    try {
      await fn();
      setOpen(false);
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  const url = `/orders/green/events/${event._id}/seat`;
  if (event.cancelled) return <p className="text-sm text-muted">{copy.cancelled}</p>;
  if (event.joined)
    return (
      <p className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-medium">{copy.joined}</span>
        <button
          onClick={() => send(() => api(url, {method: 'DELETE'}))}
          className="text-muted underline underline-offset-4"
        >
          {copy.leave}
        </button>
        {error && <span role="alert">⚠ {error}</span>}
      </p>
    );
  if (!open)
    return event.left > 0 ? (
      <Button variant="outline" icon={null} onClick={() => setOpen(true)}>
        {copy.join}
      </Button>
    ) : null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send(() => api(url, {method: 'POST', body: form}));
      }}
      className="grid max-w-xl gap-4 sm:grid-cols-2"
    >
      <Field
        label={copy.name}
        required
        minLength={2}
        maxLength={80}
        value={form.name}
        onChange={(e) => setForm({...form, name: e.target.value})}
      />
      <Field
        label={copy.phone}
        required
        inputMode="numeric"
        pattern="[6-9]\d{9}"
        value={form.phone}
        onChange={(e) => setForm({...form, phone: e.target.value})}
      />
      {error && (
        <p role="alert" className="text-sm sm:col-span-2">
          ⚠ {error}
        </p>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" variant="accent" icon={null}>
          {copy.join}
        </Button>
      </div>
    </form>
  );
}

export function Events() {
  const list = useApi('/orders/green/events');
  return (
    <div className="space-y-8">
      <p className="body -mt-2">{copy.intro}</p>
      {list.error && <p className="text-muted">⚠ {list.error.message}</p>}
      {list.data?.length === 0 && <p className="text-muted">{copy.empty}</p>}
      <ul className="border-t border-rule">
        {list.data?.map((e) => {
          const point = pointOf(e);
          return (
            <li key={e._id} className="space-y-3 border-b border-rule py-6">
              <p className="font-medium">{e.title}</p>
              <p className="text-sm text-muted">
                {formatDate(e.at)} · {e.place}
                {point && (
                  <>
                    {' · '}
                    <a
                      href={osmLink(point)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-ink underline underline-offset-4"
                    >
                      {copy.map}
                    </a>
                  </>
                )}
                {' · '}
                {copy.seats(e.left, e.seats)}
              </p>
              {e.notes && <p className="text-sm">{e.notes}</p>}
              <Seat event={e} onDone={list.reload} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
