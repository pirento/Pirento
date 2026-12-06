// Admin → Pirento Green, the team's work beyond planting records: survival checks due (with the photo already on the
// order), each drive's partner, words and outside audit, planting days with who is coming, and monthly plans running.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {greenPlus} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate, formatDay} from '../../lib/format';

const copy = greenPlus.admin;
const num = (v) => (v === '' || v == null ? undefined : Number(v));

function CheckForm({due, onDone}) {
  const [f, setF] = useState({alive: String(due.trees), note: '', withPhoto: true});
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api(`/orders/staff/${due._id}/green-check`, {
        method: 'POST',
        body: {months: due.months, alive: Number(f.alive), note: f.note, withPhoto: f.withPhoto},
      });
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} className="mt-3 flex flex-wrap items-end gap-4">
      <div className="w-28">
        <Field
          label={copy.alive}
          type="number"
          min="0"
          max={due.trees}
          required
          value={f.alive}
          onChange={(e) => setF({...f, alive: e.target.value})}
        />
      </div>
      <div className="min-w-48 flex-1">
        <Field label={copy.note} maxLength={300} value={f.note} onChange={(e) => setF({...f, note: e.target.value})} />
      </div>
      <label className="flex items-center gap-2 pb-3 text-sm">
        <input
          type="checkbox"
          className="size-4"
          checked={f.withPhoto}
          onChange={(e) => setF({...f, withPhoto: e.target.checked})}
        />
        {copy.withPhoto}
      </label>
      <Button type="submit" variant="outline" icon={null}>
        {copy.save}
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm">
          ⚠ {error}
        </p>
      )}
    </form>
  );
}

function DriveForm({drive, row, onDone}) {
  const [f, setF] = useState({
    partner: row?.partner ?? '',
    about: row?.about ?? '',
    by: row?.audit?.by ?? '',
    on: row?.audit?.on ?? '',
    url: row?.audit?.url ?? '',
  });
  const [note, setNote] = useState('');
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  const save = async (e) => {
    e.preventDefault();
    setNote('');
    try {
      const audit = f.by || f.on || f.url ? {by: f.by, on: f.on, url: f.url} : null;
      await api(`/orders/staff/green/drives/${drive.slug}`, {
        method: 'PUT',
        body: {partner: f.partner, about: f.about, audit},
      });
      setNote('Saved');
      onDone();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <details className="border-b border-rule py-4">
      <summary className="cursor-pointer font-medium">{drive.name.replace(/^Sponsor trees · /, '')}</summary>
      <form onSubmit={save} className="mt-4 grid gap-4 md:grid-cols-2">
        <Field label={copy.partner} maxLength={120} value={f.partner} onChange={set('partner')} />
        <Field label={copy.auditBy} maxLength={120} value={f.by} onChange={set('by')} />
        <div className="md:col-span-2">
          <TextArea
            required={false}
            label={copy.about}
            maxLength={600}
            rows={3}
            value={f.about}
            onChange={set('about')}
          />
        </div>
        <Field label={copy.auditOn} type="date" value={f.on} onChange={set('on')} />
        <Field label={copy.auditUrl} type="url" value={f.url} onChange={set('url')} />
        <div className="flex flex-wrap items-center gap-4 md:col-span-2">
          <Button type="submit" variant="outline" icon={null}>
            {copy.saveDrive}
          </Button>
          <Link to={`/green/drives/${drive.slug}`} className="text-sm underline underline-offset-4">
            {greenPlus.drive.label}
          </Link>
          {note && (
            <span role="status" className="text-sm">
              {note}
            </span>
          )}
        </div>
      </form>
    </details>
  );
}

function EventForm({drives, onDone}) {
  const blank = {title: '', at: '', place: '', seats: '20', lat: '', lng: '', notes: '', slug: ''};
  const [f, setF] = useState(blank);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/orders/staff/green/events', {
        method: 'POST',
        body: {
          title: f.title,
          at: new Date(f.at).toISOString(),
          place: f.place,
          seats: Number(f.seats),
          notes: f.notes,
          lat: num(f.lat),
          lng: num(f.lng),
          ...(f.slug && {slug: f.slug}),
        },
      });
      setF(blank);
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} className="grid gap-4 rounded-[22px] border border-rule p-6 md:grid-cols-2">
      <Field label={copy.eventTitle} required minLength={3} maxLength={120} value={f.title} onChange={set('title')} />
      <Field label={copy.at} type="datetime-local" required value={f.at} onChange={set('at')} />
      <Field label={copy.place} required minLength={3} maxLength={200} value={f.place} onChange={set('place')} />
      <Field label={copy.seats} type="number" min="1" max="5000" required value={f.seats} onChange={set('seats')} />
      <Field label={copy.lat} type="number" step="any" value={f.lat} onChange={set('lat')} />
      <Field label={copy.lng} type="number" step="any" value={f.lng} onChange={set('lng')} />
      <label className="block md:col-span-2">
        <span className="text-sm font-medium">{greenPlus.drive.label}</span>
        <select
          value={f.slug}
          onChange={set('slug')}
          className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3"
        >
          <option value="">—</option>
          {drives.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name.replace(/^Sponsor trees · /, '')}
            </option>
          ))}
        </select>
      </label>
      <div className="md:col-span-2">
        <TextArea
          required={false}
          label={copy.notes}
          maxLength={500}
          rows={2}
          value={f.notes}
          onChange={set('notes')}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm md:col-span-2">
          ⚠ {error}
        </p>
      )}
      <div className="md:col-span-2">
        <Button type="submit" variant="outline" icon={null}>
          {copy.addEvent}
        </Button>
      </div>
    </form>
  );
}

export function GreenPlusAdmin({drives}) {
  const {data, error, reload} = useApi('/orders/staff/green/plus');
  const [note, setNote] = useState('');
  if (error) return <p className="text-muted">⚠ {error.message}</p>;
  if (!data) return null;
  const cancel = async (id) => {
    setNote('');
    try {
      await api(`/orders/staff/green/events/${id}/cancel`, {method: 'POST'});
      reload();
    } catch (err) {
      setNote(err.message);
    }
  };
  const rowOf = (slug) => data.drives.find((r) => r._id === slug);

  return (
    <div className="space-y-14">
      <p className="text-sm text-muted">{copy.plans(data.plans)}</p>

      <div>
        <p className="eyebrow">{copy.checks}</p>
        <p className="mt-2 text-sm text-muted">{copy.checksIntro}</p>
        {data.due.length === 0 ? (
          <p className="mt-4 text-muted">{copy.noChecks}</p>
        ) : (
          <ul className="mt-4 border-t border-rule">
            {data.due.map((d) => (
              <li key={`${d._id}-${d.months}`} className="border-b border-rule py-4">
                <Link to={`/orders/${d._id}`} className="font-medium underline-offset-4 hover:underline">
                  Order #{d.orderNo}
                </Link>
                <span className="text-sm text-muted">
                  {' · '}
                  {d.trees} trees · {d.drive} · {d.site} · {greenPlus.checks.due(d.months, formatDay(d.on))}
                </span>
                <CheckForm due={d} onDone={reload} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="eyebrow">{copy.drives}</p>
        <p className="mt-2 text-sm text-muted">{copy.drivesIntro}</p>
        <div className="mt-4 border-t border-rule">
          {drives
            .filter((d) => d.slug !== 'green-donate')
            .map((d) => (
              <DriveForm key={d.slug} drive={d} row={rowOf(d.slug)} onDone={reload} />
            ))}
        </div>
      </div>

      <div className="space-y-6">
        <p className="eyebrow">{copy.events}</p>
        {note && (
          <p role="alert" className="text-sm">
            ⚠ {note}
          </p>
        )}
        <ul className="border-t border-rule">
          {data.events.map((e) => (
            <li key={e._id} className="space-y-2 border-b border-rule py-4">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-medium">{e.title}</span>
                <span className="text-sm text-muted">
                  {formatDate(e.at)} · {e.place} · {copy.people(e.taken)} / {e.seats}
                  {e.cancelled && ` · ${greenPlus.events.cancelled}`}
                </span>
                {!e.cancelled && new Date(e.at) > new Date() && (
                  <button
                    onClick={() => cancel(e._id)}
                    className="text-sm text-muted underline underline-offset-4 hover:text-ink"
                  >
                    {copy.cancelEvent}
                  </button>
                )}
              </p>
              {e.people.length > 0 && (
                <p className="text-sm text-muted">{e.people.map((p) => `${p.name} (${p.phone})`).join(' · ')}</p>
              )}
            </li>
          ))}
        </ul>
        <EventForm drives={drives.filter((d) => d.slug !== 'green-donate')} onDone={reload} />
      </div>
    </div>
  );
}
