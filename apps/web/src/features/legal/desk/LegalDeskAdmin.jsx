// Admin → Legal desk: free consultation times with a call link, the expert profiles customers see on their orders
// (your own; a superadmin may fix anyone's), and the ratings left after completed orders.
import {useState} from 'react';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {legalDesk} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useSession} from '../../../lib/api/session';
import {useApi} from '../../../lib/api/useApi';
import {formatDate, formatDay} from '../../../lib/format';
import {DataTable} from '../../admin/DataTable';

const copy = legalDesk.admin;
const TITLES = ['Advocate', 'Chartered Accountant', 'Company Secretary', 'Legal associate'];

function Problem({text}) {
  return text ? (
    <p role="alert" className="mt-3 text-sm">
      ⚠ {text}
    </p>
  ) : null;
}

const india = (d, opts) => new Date(d).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', ...opts});

/** The next seven days at a glance, India time: each day's slots, booked ones marked with their order. */
function Week({slots}) {
  if (!slots) return null;
  const days = Array.from({length: 7}, (_, i) => india(Date.now() + i * 86_400_000, {dateStyle: 'medium'}));
  const on = (day) => slots.filter((s) => india(s.start, {dateStyle: 'medium'}) === day);
  return (
    <ol className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {days.map((day) => (
        <li key={day} className="rounded-[14px] border border-rule p-3 text-sm">
          <p className="font-medium">{day}</p>
          <ul className="mt-2 space-y-1">
            {on(day).length === 0 && <li className="text-muted">—</li>}
            {on(day).map((s) => (
              <li key={s._id} className={s.orderId ? '' : 'text-muted'}>
                {india(s.start, {timeStyle: 'short'})} · {s.orderId ? copy.booked(s.orderNo) : copy.free}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function Slots() {
  const slots = useApi('/orders/staff/legal/slots');
  const [f, setF] = useState({date: '', times: '', minutes: '30', link: ''});
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const times = f.times
        .split(',')
        .map((t) => t.trim().padStart(5, '0'))
        .filter(Boolean);
      await api('/orders/staff/legal/slots', {method: 'POST', body: {...f, times, minutes: Number(f.minutes)}});
      setF((x) => ({...x, times: ''}));
      slots.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = async (id) => {
    await api(`/orders/staff/legal/slots/${id}`, {method: 'DELETE'}).catch((err) => setError(err.message));
    slots.reload();
  };
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl">{copy.slots.label}</h2>
        <p className="mt-2 text-sm text-muted">{copy.slots.intro}</p>
      </div>
      <form onSubmit={add} className="grid gap-4 md:grid-cols-4">
        <Field required label={copy.date} type="date" value={f.date} onChange={set('date')} />
        <Field required label={copy.times} value={f.times} maxLength={200} onChange={set('times')} />
        <Field label={copy.minutes} inputMode="numeric" value={f.minutes} onChange={set('minutes')} />
        <Field required label={copy.link} type="url" value={f.link} maxLength={300} onChange={set('link')} />
        <div className="md:col-span-4">
          <Button type="submit" icon={null}>
            {copy.add}
          </Button>
          <Problem text={error} />
        </div>
      </form>
      <Week slots={slots.data} />
      <DataTable
        error={slots.error}
        rows={slots.data}
        columns={[
          {label: 'When', cell: (s) => formatDate(s.start)},
          {label: 'Minutes', cell: (s) => s.minutes},
          {label: 'With', cell: (s) => s.staffEmail},
          {label: 'Status', cell: (s) => (s.orderId ? copy.booked(s.orderNo) : copy.free)},
          {
            label: '',
            cell: (s) =>
              !s.orderId && (
                <button onClick={() => remove(s._id)} className="underline underline-offset-4">
                  {copy.remove}
                </button>
              ),
          },
        ]}
      />
    </section>
  );
}

function ExpertForm({userId, current, onSaved}) {
  const [f, setF] = useState({
    name: current?.name ?? '',
    title: current?.title ?? TITLES[0],
    qualification: current?.qualification ?? '',
    registration: current?.registration ?? '',
    years: String(current?.years ?? 0),
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api(`/orders/staff/legal/experts/${userId}`, {method: 'PUT', body: {...f, years: Number(f.years) || 0}});
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} className="grid gap-4 md:grid-cols-5">
      <Field required label="Name" maxLength={80} value={f.name} onChange={set('name')} />
      <label className="block">
        <span className="text-sm font-medium">Title</span>
        <select
          value={f.title}
          onChange={set('title')}
          className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base"
        >
          {TITLES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <Field label="Qualification" maxLength={120} value={f.qualification} onChange={set('qualification')} />
      <Field label="Registration no." maxLength={60} value={f.registration} onChange={set('registration')} />
      <Field label="Years in practice" inputMode="numeric" value={f.years} onChange={set('years')} />
      <div className="md:col-span-5">
        <Button type="submit" icon={null}>
          {copy.save}
        </Button>
        <Problem text={error} />
      </div>
    </form>
  );
}

function Experts() {
  const {user} = useSession();
  const experts = useApi('/orders/staff/legal/experts');
  const mine = experts.data?.find((e) => e.userId === user?._id);
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl">{copy.experts.label}</h2>
        <p className="mt-2 text-sm text-muted">{copy.experts.intro}</p>
      </div>
      {experts.data && user && (
        <div className="rounded-[22px] border border-rule p-6">
          <p className="eyebrow mb-5">{copy.me}</p>
          <ExpertForm key={mine?.updatedAt ?? 'new'} userId={user._id} current={mine} onSaved={experts.reload} />
        </div>
      )}
      <DataTable
        error={experts.error}
        rows={experts.data}
        rowKey={(e) => e.userId}
        columns={[
          {label: 'Name', cell: (e) => e.name},
          {label: 'Title', cell: (e) => e.title},
          {label: 'Qualification', cell: (e) => e.qualification},
          {label: 'Registration', cell: (e) => e.registration},
          {label: 'Years', right: true, cell: (e) => e.years},
        ]}
      />
    </section>
  );
}

function Ratings() {
  const ratings = useApi('/orders/staff/legal/ratings');
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl">{copy.ratings.label}</h2>
        <p className="mt-2 text-sm text-muted">{copy.ratings.intro}</p>
        {ratings.data?.average != null && <p className="mt-3">{copy.average(ratings.data.average)}</p>}
      </div>
      <DataTable
        error={ratings.error}
        rows={ratings.data?.rows}
        columns={[
          {label: 'Order', cell: (r) => `#${r.orderNo} · ${r.serviceName}`},
          {label: 'With', cell: (r) => r.assignee?.email ?? '—'},
          {label: 'Stars', right: true, cell: (r) => r.rating.stars},
          {label: 'Comment', cell: (r) => r.rating.comment || '—'},
          {label: 'Date', cell: (r) => formatDay(r.rating.at)},
        ]}
      />
    </section>
  );
}

export function LegalDeskAdmin() {
  return (
    <div className="space-y-16">
      <Slots />
      <Experts />
      <Ratings />
    </div>
  );
}
