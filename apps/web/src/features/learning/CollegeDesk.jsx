// Intern → College: for a college's placement team. Ask to join; once approved, share the code and follow the
// students who joined with it.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {internGrowth} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDay} from '../../lib/format';
import {DataTable} from '../admin/DataTable';

const copy = internGrowth.college;
const EMPTY = {name: '', city: '', website: '', contactName: '', phone: ''};

function Ask({onDone}) {
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError('');
        try {
          await api('/learning/colleges', {method: 'POST', body: f});
          onDone();
        } catch (err) {
          setError(err.message);
        }
      }}
      className="grid max-w-3xl gap-4 sm:grid-cols-2"
    >
      <Field label={copy.name} required maxLength={120} value={f.name} onChange={set('name')} />
      <Field label={copy.city} required maxLength={60} value={f.city} onChange={set('city')} />
      <Field label={copy.website} type="url" maxLength={300} value={f.website} onChange={set('website')} />
      <Field label={copy.contact} required maxLength={80} value={f.contactName} onChange={set('contactName')} />
      <Field label={copy.phone} required inputMode="numeric" maxLength={10} value={f.phone} onChange={set('phone')} />
      <div className="sm:col-span-2">
        <Button type="submit" icon={null}>
          {copy.ask}
        </Button>
        {error && (
          <p role="alert" className="mt-3 text-sm">
            ⚠ {error}
          </p>
        )}
      </div>
    </form>
  );
}

export function CollegeDesk() {
  const me = useApi('/learning/colleges/me');
  const c = me.data;
  const students = useApi(c?.status === 'approved' ? '/learning/colleges/me/students' : null);
  if (me.loading) return null;
  if (!c) {
    return (
      <DashSection n={1} id="ask" label={copy.ask} title={copy.ask}>
        <Ask onDone={me.reload} />
      </DashSection>
    );
  }
  if (c.status !== 'approved')
    return <p className="body">{c.status === 'requested' ? copy.waiting : c.note || c.status}</p>;
  return (
    <DashSection n={1} id="students" label={copy.students} title={copy.code(c.code)}>
      <DataTable
        rows={students.data}
        empty={copy.empty}
        rowKey={(r) => r.email}
        columns={[
          {label: 'Student', cell: (r) => `${r.name || r.email}${r.rollNo ? ` · ${r.rollNo}` : ''}`},
          {
            label: 'Programme',
            cell: (r) =>
              r.programme
                ? `${r.programme.months} months · ${r.programme.status}${r.programme.grade ? ` · ${r.programme.grade}` : ''}`
                : '—',
          },
          {label: 'Certificates', right: true, cell: (r) => r.certificates.length},
          {
            label: 'Applications',
            cell: (r) =>
              Object.entries(r.applications)
                .map(([k, n]) => `${k} ${n}`)
                .join(', ') || '—',
          },
          {label: 'Joined', cell: (r) => formatDay(r.joinedAt)},
        ]}
      />
    </DashSection>
  );
}
