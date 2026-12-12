// Admin → Grievances: complaints to the grievance officer (support's /staff/grievances), nearest deadline first.
// Acknowledge, then resolve or reject with the written decision the person gets by email; team notes stay inside.
// Superadmins name the officer shown on /grievance (catalog PUT /staff/officer).
import {useState} from 'react';
import {Mail} from 'lucide-react';
import {GRIEVANCE_TOPICS} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Label} from '../../components/ui/Heading';
import {Tag} from '../../components/ui/Tag';
import {TextArea} from '../../components/ui/TextArea';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {useSession} from '../../lib/api/session';
import {formatDate} from '../../lib/format';
import {StaffQueue} from './StaffQueue';

const FILTERS = [
  {label: 'Open', value: ''},
  {label: 'Past a deadline', value: 'late=1'},
  {label: 'Resolved', value: 'resolved'},
  {label: 'Rejected', value: 'rejected'},
];
const STATUS = {received: 'Received', acknowledged: 'Acknowledged', resolved: 'Resolved', rejected: 'Rejected'};
const topicOf = (id) => GRIEVANCE_TOPICS.find((t) => t.id === id)?.label ?? id;

function GrievanceRow({g, onChange}) {
  const [answer, setAnswer] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const open = g.status === 'received' || g.status === 'acknowledged';
  const late = open && new Date(g.status === 'received' ? g.ackDueAt : g.dueAt) < new Date();
  const send = async (path, body) => {
    setBusy(true);
    setError('');
    try {
      await api(`/support/staff/grievances/${g._id}/${path}`, {method: 'POST', body});
      setNote('');
      onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="border-b border-rule">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 py-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium">
            #{g.grievanceNo} · {g.name}
          </span>
          <span className="block text-sm text-muted">
            {topicOf(g.topic)}
            {g.ref && ` · ${g.ref}`} · received {formatDate(g.createdAt)}
            {open &&
              ` · ${g.status === 'received' ? 'acknowledge by' : 'answer by'} ${formatDate(g.status === 'received' ? g.ackDueAt : g.dueAt)}`}
          </span>
        </span>
        <span className="flex gap-2">
          {late && <Tag tone="accent">Late</Tag>}
          <Tag tone={open ? 'accent' : 'rule'}>{STATUS[g.status]}</Tag>
        </span>
      </summary>
      <div className="grid gap-8 pb-8 md:grid-cols-2">
        <div className="space-y-4 text-sm">
          <p className="whitespace-pre-line break-words">{g.text}</p>
          <p>
            <a href={`mailto:${g.email}`} className="inline-flex items-center gap-2 underline underline-offset-4">
              <Mail aria-hidden className="size-4" /> {g.email}
            </a>
            {g.phone && ` · ${g.phone}`}
          </p>
          {g.answer && (
            <p className="rounded-[14px] bg-tint p-4 whitespace-pre-line">
              <span className="block font-medium">Decision sent</span>
              {g.answer}
            </p>
          )}
          {(g.notes ?? []).map((n, i) => (
            <p key={i} className="text-muted">
              {n.by}, {formatDate(n.at)}: {n.body}
            </p>
          ))}
        </div>
        <div className="space-y-4">
          {open && (
            <>
              {g.status === 'received' && (
                <Button variant="outline" icon={null} disabled={busy} onClick={() => send('acknowledge', {})}>
                  Acknowledge (they get an email)
                </Button>
              )}
              <TextArea
                label="Decision for the person (sent by email)"
                maxLength={4000}
                rows={4}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
              <span className="flex flex-wrap gap-2">
                <Button icon={null} disabled={busy} onClick={() => send('resolve', {answer})}>
                  Resolve
                </Button>
                <Button variant="outline" icon={null} disabled={busy} onClick={() => send('reject', {answer})}>
                  Reject
                </Button>
              </span>
            </>
          )}
          <Field
            label="Team note (only staff see it)"
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            variant="outline"
            icon={null}
            disabled={busy || !note.trim()}
            onClick={() => send('notes', {body: note})}
          >
            Add note
          </Button>
          {error && (
            <p role="alert" className="text-sm">
              ⚠ {error}
            </p>
          )}
          {g.handledBy && <p className="text-sm text-muted">Last changed by {g.handledBy}</p>}
        </div>
      </div>
    </details>
  );
}

function Officer() {
  const current = useApi('/catalog/settings');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const shown = form ?? current.data?.officer ?? {name: '', title: '', email: '', phone: ''};
  const set = (k) => (e) => setForm({...shown, [k]: e.target.value});
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/catalog/staff/officer', {method: 'PUT', body: shown});
      setForm(null);
      current.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} className="mb-10 space-y-4 rounded-[22px] border border-rule p-6">
      <Label n={1}>The grievance officer</Label>
      <p className="text-sm text-muted">Shown on /grievance. Name the person the company appointed.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" required maxLength={100} value={shown.name} onChange={set('name')} />
        <Field label="Title" maxLength={100} value={shown.title ?? ''} onChange={set('title')} />
        <Field label="Email" type="email" required maxLength={200} value={shown.email} onChange={set('email')} />
        <Field label="Phone" maxLength={20} value={shown.phone ?? ''} onChange={set('phone')} />
      </div>
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
      <Button icon={null} disabled={!form}>
        Save officer
      </Button>
    </form>
  );
}

export function Grievances() {
  const {user} = useSession();
  return (
    <>
      {user?.role === 'superadmin' && <Officer />}
      <StaffQueue
        path="/support/staff/grievances"
        filters={FILTERS}
        byProduct={{}}
        search="Grievance number, name, email or words"
        render={(g, reload) => <GrievanceRow key={g._id} g={g} onChange={reload} />}
      />
    </>
  );
}
