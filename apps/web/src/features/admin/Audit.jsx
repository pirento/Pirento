// Audit trail: every staff action, newest first, filtered by who, action, target and dates; older pages, a CSV,
// and a check that no row was changed or taken out since it was written.
import {useEffect, useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {DataTable} from './DataTable';

const when = (d) => new Date(d).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'});
const BLANK = {who: '', action: '', target: '', from: '', to: ''};
const queryOf = (f, before) => new URLSearchParams(Object.entries({...f, before}).filter(([, v]) => v)).toString();

export function Audit() {
  const [form, setForm] = useState(BLANK);
  const [filter, setFilter] = useState(BLANK);
  const [rows, setRows] = useState(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState(null);
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async (before) => {
    setError(null);
    try {
      const page = await api(`/auth/admin/audit?${queryOf(filter, before)}`);
      setRows((r) => (before ? [...(r ?? []), ...page.items] : page.items));
      setMore(page.more);
    } catch (err) {
      setError(err);
    }
  };
  useEffect(() => {
    setRows(null);
    load();
  }, [filter]);

  const run = async (job) => {
    setBusy(true);
    try {
      await job();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const set = (k) => (e) => setForm((f) => ({...f, [k]: e.target.value}));

  return (
    <div className="space-y-6">
      <form
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(form);
        }}
      >
        <Field label="Who (email)" value={form.who} maxLength={80} onChange={set('who')} />
        <Field label="Action starts with" value={form.action} maxLength={60} onChange={set('action')} />
        <Field label="On (ID, email, number)" value={form.target} maxLength={80} onChange={set('target')} />
        <Field label="From" type="date" value={form.from} onChange={set('from')} />
        <Field label="To" type="date" value={form.to} onChange={set('to')} />
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-5">
          <Button type="submit" icon={null}>
            Show
          </Button>
          <Button
            type="button"
            variant="outline"
            icon={null}
            onClick={() => {
              setForm(BLANK);
              setFilter(BLANK);
            }}
          >
            Clear
          </Button>
          <Button
            type="button"
            variant="outline"
            icon={null}
            disabled={busy}
            onClick={() => run(() => saveFile(`/auth/admin/audit.csv?${queryOf(filter)}`, 'pirento-audit.csv'))}
          >
            Download CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            icon={null}
            disabled={busy}
            onClick={() => run(async () => setCheck(await api('/auth/admin/audit/check')))}
          >
            Check the chain
          </Button>
        </div>
      </form>
      {check && (
        <p role="status" className="text-sm">
          {check.brokenAt === null
            ? `Intact: ${check.checked.toLocaleString('en-IN')} rows, none changed or taken out.`
            : `⚠ Broken at row ${check.brokenAt}: that row was changed, or one before it was taken out. ${check.checked} rows before it hold.`}
        </p>
      )}
      <DataTable
        error={error}
        rows={rows}
        empty="No staff actions match."
        columns={[
          {label: 'No', cell: (r) => r.seq ?? '—'},
          {label: 'When', cell: (r) => when(r.createdAt)},
          {label: 'Who', cell: (r) => r.actorEmail},
          {label: 'Action', cell: (r) => <code className="text-xs">{r.action}</code>},
          {label: 'On', cell: (r) => r.target},
          {label: 'Detail', cell: (r) => r.detail || '—'},
        ]}
      />
      {more && (
        <Button variant="outline" icon={null} disabled={busy} onClick={() => run(() => load(rows.at(-1)._id))}>
          Older
        </Button>
      )}
    </div>
  );
}
