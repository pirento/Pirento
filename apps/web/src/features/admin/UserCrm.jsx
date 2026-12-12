// The account across Pirento for the team: each product's short summary, the team's private notes and tags.
import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {READ_ONLY_ROLES} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Label} from '../../components/ui/Heading';
import {Tag} from '../../components/ui/Tag';
import {TextArea} from '../../components/ui/TextArea';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {useSession} from '../../lib/api/session';
import {viewAs} from '../../data/site';
import {formatDate} from '../../lib/format';

const words = (key) => key.replace(/([A-Z])/g, ' $1').toLowerCase();
// Each service words its own summary for Pirento AI; the team sees the plain values, lists as a count.
const lines = (data) =>
  Object.entries(data ?? {})
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
    .map(([k, v]) => [words(k), String(v)])
    .concat(
      Object.entries(data ?? {})
        .filter(([, v]) => Array.isArray(v))
        .map(([k, v]) => [words(k), `${v.length}`]),
    );

export function UserCrm({id, user, me, onSaved}) {
  const overview = useApi(`/auth/admin/users/${id}/overview`);
  const canWrite = !READ_ONLY_ROLES.includes(me.role);
  const [note, setNote] = useState('');
  const [tags, setTags] = useState(null); // the text being edited, null when not editing
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (path, method, body, after) => {
    setBusy(true);
    setError('');
    try {
      await api(`/auth/admin/users/${id}/${path}`, {method, body});
      after();
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const areas = Object.entries(overview.data ?? {});
  const {startView} = useSession();
  const navigate = useNavigate();
  const [reason, setReason] = useState(null); // the reason being typed, null when the form is closed
  const view = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api(`/auth/admin/users/${id}/view`, {method: 'POST', body: {reason}});
      startView(data.token, data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <section className="space-y-6">
        <Label n={3}>Across Pirento</Label>
        {overview.error && <p className="text-sm">⚠ {overview.error.message}</p>}
        {!overview.data && !overview.error && <p className="text-sm text-muted">Loading…</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {areas.map(([name, data]) => (
            <div key={name} className="rounded-[22px] border border-rule p-6">
              <p className="eyebrow">{name}</p>
              {data === null ? (
                <p className="mt-3 text-sm text-muted">Did not answer.</p>
              ) : (
                <dl className="mt-3 space-y-1 text-sm">
                  {lines(data).length === 0 && <p className="text-muted">Nothing yet.</p>}
                  {lines(data).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4">
                      <dt className="text-muted">{k}</dt>
                      <dd className="min-w-0 text-right break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          ))}
        </div>
      </section>

      {canWrite && user.role === 'customer' && (
        <section className="space-y-3">
          <p className="text-sm text-muted">{viewAs.about}</p>
          {reason === null ? (
            <Button variant="outline" icon={null} onClick={() => setReason('')}>
              {viewAs.button}
            </Button>
          ) : (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                view();
              }}
            >
              <label className="grow text-sm">
                {viewAs.reason}
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  minLength={3}
                  maxLength={200}
                  required
                  className="mt-2 block w-full rounded-full border border-rule bg-paper px-4 py-2 focus:border-ink"
                />
              </label>
              <Button icon={null} disabled={busy}>
                {viewAs.button}
              </Button>
            </form>
          )}
        </section>
      )}

      <section className="space-y-6">
        <Label n={4}>Team notes</Label>
        <p className="text-sm text-muted">Only the team sees these. They go with the account when it is deleted.</p>
        {error && (
          <p role="alert" className="text-sm">
            ⚠ {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {(user.tags ?? []).map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
          {!user.tags?.length && <span className="text-sm text-muted">No tags.</span>}
          {canWrite && tags === null && (
            <button
              type="button"
              onClick={() => setTags((user.tags ?? []).join(', '))}
              className="text-sm underline underline-offset-4"
            >
              Change tags
            </button>
          )}
        </div>
        {tags !== null && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const list = [
                ...new Set(
                  tags
                    .split(',')
                    .map((t) => t.trim().toLowerCase())
                    .filter(Boolean),
                ),
              ];
              send('tags', 'PUT', {tags: list}, () => setTags(null));
            }}
          >
            <label className="grow text-sm">
              Tags, separated by commas (up to 10: letters, digits, spaces, dashes)
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                className="mt-2 block w-full rounded-full border border-rule bg-paper px-4 py-2 focus:border-ink"
              />
            </label>
            <Button icon={null} disabled={busy}>
              Save tags
            </Button>
            <Button type="button" variant="outline" icon={null} onClick={() => setTags(null)}>
              Cancel
            </Button>
          </form>
        )}
        {canWrite && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              send('notes', 'POST', {text: note}, () => setNote(''));
            }}
          >
            <TextArea
              label="Add a note"
              value={note}
              maxLength={1000}
              rows={3}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button icon={null} disabled={busy || note.trim().length < 2}>
              Add note
            </Button>
          </form>
        )}
        <ul className="divide-y divide-rule rounded-[18px] border border-rule">
          {!user.staffNotes?.length && <li className="px-4 py-4 text-sm text-muted">No notes yet.</li>}
          {[...(user.staffNotes ?? [])].reverse().map((n, i) => (
            <li key={`${n.at}-${i}`} className="px-4 py-4">
              <p className="text-sm whitespace-pre-wrap">{n.text}</p>
              <p className="mt-1 text-xs text-muted">
                {n.by} · {formatDate(n.at)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
