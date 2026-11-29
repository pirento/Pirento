// Admin → Pirento AI → Learning: how the AI does on each kind of work (last 30 days: how often, how often it ended
// well, how fast, tokens), people's ratings, the daily learning runs, and the lessons: proposed ones to approve, edit
// or reject, approved ones to retire, and a lesson of your own. Approved lessons reach the AI's prompts; the model
// itself is never retrained.
import {useState} from 'react';
import {Check, Plus, RefreshCw, X} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {StatsRow} from '../../components/ui/Blocks';
import {Field} from '../../components/ui/Field';
import {Tag} from '../../components/ui/Tag';
import {TextArea} from '../../components/ui/TextArea';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';

const chip = (on) =>
  `rounded-full border px-4 py-2 text-sm ${on ? 'border-ink bg-ink text-paper' : 'border-rule hover:border-ink'}`;
const SOURCE = {learning: 'Learning run', correction: 'Team correction', staff: 'Written by staff'};

function LessonRow({l, onChange}) {
  const [f, setF] = useState({title: l.title, text: l.text ?? '', output: l.output ?? ''});
  const [msg, setMsg] = useState('');
  const decide = async (status) => {
    setMsg('');
    try {
      await api(`/ai/staff/ai/learning/${l._id}`, {method: 'PATCH', body: {status, ...f}});
      onChange();
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    }
  };
  return (
    <details className="border-b border-rule">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 py-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium">{l.title}</span>
          <span className="block text-sm text-muted">
            {l.scope} · {l.type} · {SOURCE[l.source]} · {formatDate(l.createdAt)}
          </span>
        </span>
        <Tag tone="rule">{l.status}</Tag>
      </summary>
      <div className="space-y-3 pb-6 text-sm">
        {l.why && <p className="text-muted">Why: {l.why}</p>}
        {l.input && (
          <p className="rounded-[14px] bg-stone p-3 whitespace-pre-line">
            <span className="text-muted">Request: </span>
            {l.input}
          </p>
        )}
        <Field label="Title" maxLength={160} value={f.title} onChange={(e) => setF({...f, title: e.target.value})} />
        {l.type === 'example' ? (
          <TextArea
            label="Good answer"
            rows={4}
            maxLength={3000}
            value={f.output}
            onChange={(e) => setF({...f, output: e.target.value})}
            required={false}
          />
        ) : (
          <TextArea
            label="Lesson"
            rows={3}
            maxLength={4000}
            value={f.text}
            onChange={(e) => setF({...f, text: e.target.value})}
            required={false}
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          {l.status !== 'approved' && (
            <Button variant="primary" icon={Check} onClick={() => decide('approved')}>
              Approve
            </Button>
          )}
          {l.status === 'proposed' && (
            <Button variant="outline" icon={X} onClick={() => decide('rejected')}>
              Reject
            </Button>
          )}
          {l.status === 'approved' && (
            <>
              <Button variant="outline" icon={Check} onClick={() => decide('approved')}>
                Save changes
              </Button>
              <Button variant="outline" icon={X} onClick={() => decide('retired')}>
                Retire
              </Button>
            </>
          )}
          {msg && (
            <p role="status" className="text-sm">
              {msg}
            </p>
          )}
        </div>
      </div>
    </details>
  );
}

function NewLesson({scopes, onSaved}) {
  const [f, setF] = useState({scope: 'chat', type: 'note', title: '', text: ''});
  const [msg, setMsg] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api('/ai/staff/ai/learning', {method: 'POST', body: f});
      setF({...f, title: '', text: ''});
      setMsg('Added; the AI uses it from now on.');
      onSaved();
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={save} noValidate className="grid gap-4 rounded-[22px] border border-rule p-6 sm:grid-cols-2">
      <p className="font-medium sm:col-span-2">Teach it something</p>
      <label className="block">
        <span className="text-sm font-medium">For</span>
        <select
          value={f.scope}
          onChange={(e) => setF({...f, scope: e.target.value})}
          className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3"
        >
          {scopes.map((s) => (
            <option key={s} value={s}>
              {s === 'chat' ? 'Chat answers (website and WhatsApp)' : s}
            </option>
          ))}
        </select>
      </label>
      <Field label="Title" maxLength={160} value={f.title} onChange={(e) => setF({...f, title: e.target.value})} />
      <div className="sm:col-span-2">
        <TextArea
          label="The lesson"
          rows={3}
          maxLength={4000}
          value={f.text}
          onChange={(e) => setF({...f, text: e.target.value})}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" variant="primary" icon={Plus}>
          Add lesson
        </Button>
        {msg && (
          <p role="status" className="text-sm">
            {msg}
          </p>
        )}
      </div>
    </form>
  );
}

export function AiLearning() {
  const [status, setStatus] = useState('proposed');
  const one = useApi(`/ai/staff/ai/learning?status=${status}`);
  const [msg, setMsg] = useState('');
  const d = one.data;
  if (!d) return <p className="text-sm text-muted">Loading…</p>;
  const total = d.work.reduce((n, w) => n + w.total, 0);
  const ok = d.work.reduce((n, w) => n + w.ok, 0);
  const up = d.ratings.up ?? 0;
  const down = d.ratings.down ?? 0;
  const run = async () => {
    setMsg('');
    try {
      const r = await api('/ai/staff/ai/learning/run', {method: 'POST'});
      setMsg(
        r ? `${r.proposed} new lesson${r.proposed === 1 ? '' : 's'} proposed.` : 'Nothing new to learn from this week.',
      );
      one.reload();
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    }
  };
  return (
    <div className="space-y-8">
      <p className="max-w-3xl text-sm text-muted">
        Every answer and job is logged. Once a day Pirento AI reads what went wrong (answers rated down, refusals,
        errors, answers cut short) and proposes lessons; your edits to its reply drafts become examples. Approved
        lessons go into its instructions for that kind of work. The model is not retrained: it is told, with every
        request, what you approved.
      </p>
      <StatsRow
        compact
        stats={[
          {label: 'Work, 30 days', value: String(total)},
          {label: 'Ended well', value: total ? `${Math.round((ok / total) * 100)}%` : '—'},
          {label: 'Rated helpful', value: up + down ? `${Math.round((up / (up + down)) * 100)}%` : '—'},
          {label: 'Lessons in use', value: String(d.counts.approved ?? 0)},
          {label: 'Waiting for you', value: String(d.counts.proposed ?? 0)},
        ]}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-sm">
          <thead>
            <tr className="border-b border-rule text-left text-muted">
              <th className="py-2 font-normal">Kind of work</th>
              <th className="py-2 text-right font-normal">Times</th>
              <th className="py-2 text-right font-normal">Ended well</th>
              <th className="py-2 text-right font-normal">Average time</th>
              <th className="py-2 text-right font-normal">Tokens</th>
            </tr>
          </thead>
          <tbody>
            {d.work.map((w) => (
              <tr key={w.kind} className="border-b border-rule">
                <td className="py-2 font-mono">{w.kind}</td>
                <td className="py-2 text-right tabular-nums">{w.total}</td>
                <td className="py-2 text-right tabular-nums">{Math.round((w.ok / w.total) * 100)}%</td>
                <td className="py-2 text-right tabular-nums">{(w.ms / 1000).toFixed(1)} s</td>
                <td className="py-2 text-right tabular-nums">{w.tokens.toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {d.work.length === 0 && <p className="body mt-4">No AI work in the last 30 days.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" icon={RefreshCw} onClick={run}>
          Learn from this week now
        </Button>
        {msg && (
          <p role="status" className="text-sm">
            {msg}
          </p>
        )}
        {d.runs[0] && (
          <span className="text-sm text-muted">
            Last run {d.runs[0]._id}: read {d.runs[0].looked?.notHelpful ?? 0} rated-down answers and{' '}
            {d.runs[0].looked?.failures ?? 0} failures, proposed {d.runs[0].proposed}
            {d.runs[0].error && ` (${d.runs[0].error})`}.
          </span>
        )}
      </div>
      <div>
        <div className="flex flex-wrap gap-2">
          {['proposed', 'approved', 'rejected', 'retired'].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => setStatus(s)}
              className={chip(status === s)}
            >
              {s} <span className="opacity-60">{d.counts[s] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 border-t border-rule">
          {d.lessons.map((l) => (
            <LessonRow key={l._id} l={l} onChange={one.reload} />
          ))}
          {d.lessons.length === 0 && <p className="body mt-6">Nothing here.</p>}
        </div>
      </div>
      <NewLesson scopes={d.scopes} onSaved={one.reload} />
    </div>
  );
}
