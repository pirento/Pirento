// Saved replies beside a reply box: pick one to put it in the box (to edit before sending), save the box's words
// as a new one, or remove one. Shared by the ticket page and the WhatsApp inbox.
import {useState} from 'react';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';

export function ReplyTemplates({text, onPick}) {
  const list = useApi('/support/staff/templates');
  const [error, setError] = useState('');
  const items = list.data ?? [];
  const run = async (job) => {
    setError('');
    try {
      await job();
      list.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const save = () => {
    const title = prompt('A short name for this saved reply');
    if (title) run(() => api('/support/staff/templates', {method: 'POST', body: {title, body: text}}));
  };
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <label className="flex items-center gap-2">
        <span className="text-muted">Saved replies</span>
        <select
          value=""
          onChange={(e) => {
            const t = items.find((x) => x._id === e.target.value);
            if (t) onPick(text.trim() ? `${text.trim()}\n\n${t.body}` : t.body);
          }}
          className="rounded-full border border-rule bg-paper px-3 py-1.5"
        >
          <option value="">{items.length ? 'Insert one…' : 'None yet'}</option>
          {items.map((t) => (
            <option key={t._id} value={t._id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      {text.trim().length >= 2 && (
        <button type="button" onClick={save} className="underline underline-offset-4">
          Save this reply
        </button>
      )}
      {items.length > 0 && (
        <details>
          <summary className="cursor-pointer underline underline-offset-4">Manage</summary>
          <ul className="mt-2 space-y-1">
            {items.map((t) => (
              <li key={t._id} className="flex items-center gap-3">
                <span>{t.title}</span>
                <button
                  type="button"
                  className="text-muted underline underline-offset-4"
                  onClick={() =>
                    confirm(`Remove “${t.title}”?`) &&
                    run(() => api(`/support/staff/templates/${t._id}`, {method: 'DELETE'}))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {error && (
        <p role="alert" className="w-full">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
