// The team's Legal tools on an order in the queue: send a quote in parts, open a held part, set the renewal date
// and track court cases for the customer. Shown only on Legal orders, once the row is opened.
import {useState} from 'react';
import {milestonesProblem} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {legalDesk} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {CaseForm, CaseRow} from './CourtCases';

const copy = legalDesk.staff;
const dayOf = (d) => (d ? new Date(+new Date(d) + 330 * 60_000).toISOString().slice(0, 10) : '');

function Problem({text}) {
  return text ? (
    <p role="alert" className="mt-2 text-sm">
      ⚠ {text}
    </p>
  ) : null;
}

function QuoteForm({order, onChange}) {
  const [parts, setParts] = useState([{title: '', amountRupees: ''}]);
  const [serviceSlug, setServiceSlug] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const setPart = (i, k) => (e) => setParts((ps) => ps.map((p, j) => (j === i ? {...p, [k]: e.target.value} : p)));
  const send = async (e) => {
    e.preventDefault();
    const body = {parts: parts.map((p) => ({...p, amountRupees: Number(p.amountRupees)})), note};
    const problem = milestonesProblem(body.parts);
    if (problem) return setError(problem);
    try {
      await api(`/orders/staff/${order._id}/quote`, {
        method: 'POST',
        body: {...body, serviceSlug: serviceSlug || undefined},
      });
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  if (order.quoted) return <p className="text-sm text-muted">{copy.quoted}</p>;
  return (
    <form onSubmit={send} className="space-y-4">
      <p className="font-medium">{copy.quote}</p>
      <p className="text-muted">{copy.quoteIntro}</p>
      <Field label={copy.service} maxLength={80} value={serviceSlug} onChange={(e) => setServiceSlug(e.target.value)} />
      {parts.map((p, i) => (
        <div key={i} className="grid gap-3 sm:grid-cols-[1fr_9rem]">
          <Field label={copy.part(i + 1)} maxLength={80} value={p.title} onChange={setPart(i, 'title')} />
          <Field label="₹" inputMode="numeric" value={p.amountRupees} onChange={setPart(i, 'amountRupees')} />
        </div>
      ))}
      {parts.length < 6 && (
        <button
          type="button"
          onClick={() => setParts((ps) => [...ps, {title: '', amountRupees: ''}])}
          className="underline underline-offset-4"
        >
          {copy.addPart}
        </button>
      )}
      <Field label={copy.quoteNote} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <Button type="submit" icon={null}>
        {copy.send}
      </Button>
      <Problem text={error} />
    </form>
  );
}

function Renewal({order, onChange}) {
  const [date, setDate] = useState(dayOf(order.renewsAt));
  const [error, setError] = useState('');
  const save = async (value) => {
    setError('');
    try {
      await api(`/orders/staff/${order._id}/renewal`, {method: 'PATCH', body: {date: value || null}});
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Field label={copy.renewal} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Button variant="outline" icon={null} onClick={() => save(date)}>
          {legalDesk.cases.save}
        </Button>
        {order.renewsAt && (
          <button onClick={() => save('')} className="pb-3 text-muted underline underline-offset-4">
            {copy.clear}
          </button>
        )}
      </div>
      <Problem text={error} />
    </div>
  );
}

function Cases({order}) {
  const cases = useApi(`/orders/staff/${order._id}/cases`);
  return (
    <div>
      <p className="font-medium">{copy.cases}</p>
      <ul className="mt-3 border-t border-rule">
        {cases.data?.map((c) => (
          <CaseRow key={c._id} c={c} base="/orders/staff/legal/cases" reload={cases.reload} own={false} />
        ))}
      </ul>
      <details className="mt-4">
        <summary className="cursor-pointer underline underline-offset-4">{copy.addCase}</summary>
        <div className="mt-4">
          <CaseForm path={`/orders/staff/${order._id}/cases`} onSaved={cases.reload} submit={copy.addCase} />
        </div>
      </details>
    </div>
  );
}

export function StaffLegalDesk({order, onChange}) {
  const [error, setError] = useState('');
  if (order.product !== 'legal') return null;
  const release = async () => {
    try {
      await api(`/orders/staff/${order._id}/release`, {method: 'POST'});
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="space-y-8 border-t border-rule pt-6 text-sm">
      {order.quote && (
        <p>
          {legalDesk.quote.label(order.quote.part, order.quote.of)}: {order.quote.title}
          {order.held && (
            <Button variant="outline" icon={null} className="ml-3" onClick={release}>
              {copy.release}
            </Button>
          )}
        </p>
      )}
      <Problem text={error} />
      {order.consult && (
        <p>
          {legalDesk.consult.label}: {new Date(order.consult.at).toLocaleString('en-IN')} ·{' '}
          <a href={order.consult.link} className="underline underline-offset-4" target="_blank" rel="noreferrer">
            {legalDesk.consult.join}
          </a>
        </p>
      )}
      {order.rating && (
        <p>
          {copy.rated(order.rating.stars)} {order.rating.comment}
        </p>
      )}
      {!order.quote && order.status !== 'cancelled' && <QuoteForm order={order} onChange={onChange} />}
      <Renewal order={order} onChange={onChange} />
      <Cases order={order} />
    </div>
  );
}
