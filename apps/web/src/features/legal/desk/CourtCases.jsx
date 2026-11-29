// Legal → Court cases: the person's cases with CNR, court and next hearing (reminded 3 and 1 days before), the ones
// the team tracks for them, and a note of what happened at each hearing.
import {useState} from 'react';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {Tag} from '../../../components/ui/Tag';
import {legalDesk} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {formatDay} from '../../../lib/format';

const copy = legalDesk.cases;
const EMPTY = {title: '', cnr: '', court: '', nextHearing: ''};
const dayOf = (d) => (d ? new Date(+new Date(d) + 330 * 60_000).toISOString().slice(0, 10) : '');

/** The case form: adding a case, or (with `c`) changing one and noting the last hearing. */
export function CaseForm({c, path, method = 'POST', onSaved, submit = copy.save}) {
  const [f, setF] = useState(
    c ? {title: c.title, cnr: c.cnr, court: c.court, nextHearing: dayOf(c.nextHearing), note: ''} : EMPTY,
  );
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const body = {...f, nextHearing: f.nextHearing || null};
      if (!body.note) delete body.note;
      await api(path, {method, body});
      if (!c) setF(EMPTY);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
      <Field required label={copy.fields.title} maxLength={120} value={f.title} onChange={set('title')} />
      <Field label={copy.fields.cnr} maxLength={16} value={f.cnr} onChange={set('cnr')} />
      <Field label={copy.fields.court} maxLength={120} value={f.court} onChange={set('court')} />
      <Field label={copy.fields.next} type="date" value={f.nextHearing} onChange={set('nextHearing')} />
      {c && (
        <div className="md:col-span-2">
          <Field label={copy.note} maxLength={300} value={f.note} onChange={set('note')} />
        </div>
      )}
      <div className="md:col-span-2">
        <Button type="submit" icon={null}>
          {submit}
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

/** One case, opened to change it. `base` is the customer's or the team's route for this case. */
export function CaseRow({c, base, reload, own = true}) {
  const [open, setOpen] = useState(false);
  const change = async (body) => {
    await api(`${base}/${c._id}`, {method: 'PATCH', body}).catch(() => {});
    reload();
  };
  const remove = async () => {
    await api(`${base}/${c._id}`, {method: 'DELETE'}).catch(() => {});
    reload();
  };
  return (
    <li className="border-b border-rule py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="text-left">
          <span className="text-lg">{c.title}</span>
          <span className="block text-sm text-muted">
            {[c.court, c.cnr && `CNR ${c.cnr}`, c.orderId && copy.byTeam].filter(Boolean).join(' · ')}
          </span>
        </button>
        <Tag tone={c.closed ? 'rule' : 'accent'}>
          {c.closed ? copy.closed : c.nextHearing ? copy.next(formatDay(c.nextHearing)) : copy.noDate}
        </Tag>
      </div>
      {open && (
        <div className="mt-6 space-y-6">
          {c.hearings?.length > 0 && (
            <ul className="space-y-2 text-sm">
              {c.hearings.map((h) => (
                <li key={`${h.at}`}>
                  <span className="text-muted">{formatDay(h.at)}</span> · {h.note}
                </li>
              ))}
            </ul>
          )}
          <CaseForm c={c} path={`${base}/${c._id}`} method="PATCH" onSaved={reload} />
          <div className="flex flex-wrap gap-4 text-sm">
            <button onClick={() => change({closed: !c.closed})} className="underline underline-offset-4">
              {c.closed ? copy.reopen : copy.close}
            </button>
            {own && !c.orderId && (
              <button onClick={remove} className="text-muted underline underline-offset-4 hover:text-ink">
                {copy.remove}
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export function CourtCases() {
  const cases = useApi('/orders/legal/cases');
  return (
    <div className="space-y-10">
      <div className="rounded-[22px] border border-rule p-6 md:p-8">
        <p className="eyebrow mb-6">{copy.add}</p>
        <CaseForm path="/orders/legal/cases" onSaved={cases.reload} submit={copy.add} />
      </div>
      {cases.data?.length === 0 && <p className="body text-muted">{copy.empty}</p>}
      <ul className="border-t border-rule">
        {cases.data?.map((c) => (
          <CaseRow key={c._id} c={c} base="/orders/legal/cases" reload={cases.reload} />
        ))}
      </ul>
    </div>
  );
}
