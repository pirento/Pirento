// Admin → Pirento AI → Costs (estimated spend by day, job and model; the daily budget; which model runs each job)
// and Evals (test cases per job with a rubric; run them before changing a prompt, model or lesson).
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {StatsRow} from '../../components/ui/Blocks';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';
import {DataTable} from './DataTable';

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const rows = (obj) => Object.entries(obj ?? {}).map(([key, t]) => ({key, ...t}));
const select = 'rounded-full border border-rule bg-paper px-3 py-1.5 text-sm';

function ModelSettings() {
  const o = useApi('/ai/staff/ai/overview');
  const [models, setModels] = useState(null);
  const [budget, setBudget] = useState(null);
  const [note, setNote] = useState('');
  if (!o.data) return null;
  const m = models ?? Object.fromEntries(o.data.jobs.map((j) => [j.kind, j.model]));
  const save = async () => {
    setNote('');
    try {
      await api('/ai/staff/ai/settings', {
        method: 'PUT',
        body: {
          on: o.data.on,
          freeDailyLimit: o.data.freeDailyLimit,
          webSearch: o.data.webSearch,
          models: m,
          dailyBudgetInr: Number(budget ?? o.data.dailyBudgetInr) || 0,
        },
      });
      setNote('Saved.');
      o.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <section className="space-y-4">
      <h2 className="text-2xl">Model for each job</h2>
      <p className="text-sm text-muted">
        Chat always runs on Opus. Haiku costs a fraction; move a job back to Opus if its answers get worse (run its
        evals first).
      </p>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {o.data.jobs.map((j) => (
          <li
            key={j.kind}
            className="flex items-center justify-between gap-3 rounded-[14px] border border-rule px-4 py-2 text-sm"
          >
            <span className="truncate">{j.kind}</span>
            <select value={m[j.kind]} onChange={(e) => setModels({...m, [j.kind]: e.target.value})} className={select}>
              <option value="opus">Opus</option>
              <option value="haiku">Haiku</option>
            </select>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-56">
          <Field
            label="Daily budget (₹, 0 = no warning)"
            type="number"
            min={0}
            value={budget ?? o.data.dailyBudgetInr}
            onChange={(e) => setBudget(e.target.value)}
          />
        </div>
        <Button variant="outline" icon={null} onClick={save}>
          Save
        </Button>
        {note && <p className="text-sm">{note}</p>}
      </div>
    </section>
  );
}

export function AiCosts({canEdit}) {
  const [days, setDays] = useState(30);
  const c = useApi(`/ai/staff/ai/costs?days=${days}`);
  const d = c.data;
  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center gap-3">
        {[7, 30, 90].map((n) => (
          <Button key={n} variant={days === n ? 'primary' : 'outline'} icon={null} onClick={() => setDays(n)}>
            {n} days
          </Button>
        ))}
      </div>
      {d && (
        <>
          <StatsRow
            compact
            stats={[
              {label: `Estimated, ${d.days} days`, value: rupees(d.totalInr)},
              {label: 'A day, on average', value: rupees(d.totalInr / d.days)},
              {label: 'Daily budget', value: d.budgetInr ? rupees(d.budgetInr) : 'Off'},
            ]}
          />
          <p className="text-xs text-muted">{d.note}</p>
          <DataTable
            rows={rows(d.byKind).sort((a, b) => b.inr - a.inr)}
            rowKey={(r) => r.key}
            columns={[
              {label: 'Work', cell: (r) => r.key},
              {label: 'Calls', right: true, cell: (r) => r.calls},
              {label: 'Tokens in', right: true, cell: (r) => r.tokensIn.toLocaleString('en-IN')},
              {label: 'Tokens out', right: true, cell: (r) => r.tokensOut.toLocaleString('en-IN')},
              {label: 'Estimated', right: true, cell: (r) => rupees(r.inr)},
            ]}
          />
          <DataTable
            rows={rows(d.byModel)}
            rowKey={(r) => r.key}
            columns={[
              {label: 'Model', cell: (r) => r.key},
              {label: 'Calls', right: true, cell: (r) => r.calls},
              {label: 'Estimated', right: true, cell: (r) => rupees(r.inr)},
            ]}
          />
        </>
      )}
      {canEdit && <ModelSettings />}
    </div>
  );
}

export function AiEvals({canEdit}) {
  const [kind, setKind] = useState('');
  const evals = useApi(`/ai/staff/ai/evals?kind=${encodeURIComponent(kind)}`);
  const [f, setF] = useState({title: '', input: '{\n  \n}', rubric: ''});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const d = evals.data;
  const run = async (fn) => {
    setNote('');
    try {
      await fn();
      evals.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const add = (e) => {
    e.preventDefault();
    let input;
    try {
      input = JSON.parse(f.input);
    } catch {
      return setNote('⚠ The input must be JSON');
    }
    run(async () => {
      await api('/ai/staff/ai/evals', {method: 'POST', body: {kind, title: f.title, input, rubric: f.rubric}});
      setF({title: '', input: '{\n  \n}', rubric: ''});
    });
  };
  const runAll = () =>
    run(async () => {
      setBusy(true);
      try {
        await api(`/ai/staff/ai/evals/${kind}/run`, {method: 'POST'});
      } finally {
        setBusy(false);
      }
    });
  return (
    <div className="space-y-8">
      <p className="text-sm text-muted">
        Test cases for each job: an input like the real ones (never a customer’s details) and what a good answer must
        do. Run them before changing a prompt, a model or a lesson. A run costs real tokens.
      </p>
      <select value={kind} onChange={(e) => setKind(e.target.value)} className={select} aria-label="Job">
        <option value="">Choose a job</option>
        {d?.kinds.map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      {kind && d && (
        <>
          <ul className="border-t border-rule text-sm">
            {d.cases.map((c) => (
              <li key={c._id} className="flex items-center justify-between gap-3 border-b border-rule py-3">
                <span>{c.title}</span>
                <button
                  onClick={() => run(() => api(`/ai/staff/ai/evals/${c._id}`, {method: 'DELETE'}))}
                  className="text-muted underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {canEdit && d.cases.length > 0 && (
            <Button icon={null} onClick={runAll} disabled={busy}>
              {busy ? 'Running…' : `Run ${d.cases.length} cases`}
            </Button>
          )}
          {d.runs.map((r) => (
            <details key={r._id} className="rounded-[14px] border border-rule p-4 text-sm">
              <summary className="cursor-pointer">
                {formatDate(r.createdAt)} · {r.model} · {r.passed}/{r.total} passed · {r.by}
              </summary>
              <ul className="mt-3 space-y-1">
                {r.results.map((x) => (
                  <li key={x.caseId}>
                    {x.pass ? '✓' : '✗'} {x.title} · {x.score}/10
                    {x.why && <span className="text-muted"> · {x.why}</span>}
                  </li>
                ))}
              </ul>
            </details>
          ))}
          <form onSubmit={add} className="max-w-3xl space-y-4 rounded-[18px] border border-rule p-5">
            <Field
              label="Case title"
              required
              maxLength={120}
              value={f.title}
              onChange={(e) => setF({...f, title: e.target.value})}
            />
            <TextArea
              label="Input (JSON, as the job receives it)"
              rows={6}
              value={f.input}
              onChange={(e) => setF({...f, input: e.target.value})}
            />
            <TextArea
              label="What a good answer must do"
              rows={3}
              maxLength={2000}
              value={f.rubric}
              onChange={(e) => setF({...f, rubric: e.target.value})}
            />
            <Button type="submit" icon={null}>
              Add case
            </Button>
          </form>
        </>
      )}
      {note && <p className="text-sm">{note}</p>}
    </div>
  );
}
