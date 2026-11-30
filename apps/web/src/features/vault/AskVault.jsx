// Vault overview: "Ask your vault". A question answered by Pirento AI from the person's own records, opened with
// their PIN for this one answer; secret fields are never sent and nothing is kept.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {aiActions} from '../../data/site';
import {api} from '../../lib/api/client';
import {shown, useUnlock} from './unlock';

const copy = aiActions.vault;

export function AskVault() {
  const guard = useUnlock();
  const [q, setQ] = useState('');
  const [out, setOut] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ask = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      setOut(await guard((headers) => api('/vault/ask', {method: 'POST', headers, body: {question: q}})));
    } catch (err) {
      setError(shown(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <p className="body">{copy.body}</p>
      <form onSubmit={ask} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field label={copy.title} maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button type="submit" icon={null} disabled={busy || q.trim().length < 5}>
          {copy.ask}
        </Button>
      </form>
      {out && (
        <div role="status" className="rounded-[18px] bg-stone p-5 text-sm">
          <p className="whitespace-pre-wrap">{out.answer}</p>
          {out.records?.length > 0 && (
            <p className="mt-3 text-xs text-muted">
              {copy.from}: {out.records.join(', ')}
            </p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
