// Black → Invoices: the business printed on invoices, making a GST invoice for a client (tax worked out as you type)
// and the list with what has come in against each. An invoice opens to print (?invoice=<id>).
import {useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {STATE_NAMES, invoiceTotals} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {blackBooks} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {formatDay} from '../../../lib/format';
import {InvoiceView} from './InvoiceView';
import {Note, Select, rs, toPaise, today} from './ui';

const copy = blackBooks.invoices;
const GST = [0, 0.25, 3, 5, 12, 18, 28];

function BusinessForm({business, onSaved}) {
  const [f, setF] = useState({name: '', gstin: '', state: '', address: '', prefix: 'INV', ...business});
  const [note, setNote] = useState('');
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  const save = async (e) => {
    e.preventDefault();
    try {
      const {name, gstin, state, address, prefix} = f;
      await api('/black/books/business', {method: 'PUT', body: {name, gstin, state, address, prefix}});
      setNote('Saved');
      onSaved();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <p className="eyebrow">{copy.business}</p>
      <p className="text-sm text-muted">{copy.businessNote}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Business name" required maxLength={160} value={f.name} onChange={set('name')} />
        <Field label="GSTIN (if registered)" maxLength={15} value={f.gstin ?? ''} onChange={set('gstin')} />
        <Select label="State (when there is no GSTIN)" value={f.state ?? ''} onChange={set('state')}>
          <option value="">—</option>
          {STATE_NAMES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Field label="Invoice number prefix" maxLength={8} value={f.prefix ?? ''} onChange={set('prefix')} />
      </div>
      <Field label="Address" maxLength={400} value={f.address ?? ''} onChange={set('address')} />
      <Note note={note} />
      <Button type="submit" variant="outline" icon={null}>
        {copy.saveBusiness}
      </Button>
    </form>
  );
}

const blank = () => ({desc: '', hsn: '', qty: '1', rate: '', gst: '18'});

function MakeInvoice({business, clients, onMade}) {
  const [clientId, setClientId] = useState(clients[0]?._id ?? '');
  const [date, setDate] = useState(today());
  const [due, setDue] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([blank()]);
  const [note, setNote] = useState('');
  if (!clients.length) return <p className="text-muted">{copy.needClient}</p>;
  const client = clients.find((c) => c._id === clientId);
  const parsed = lines.map((l) => ({
    desc: l.desc,
    hsn: l.hsn || undefined,
    qty: Number(l.qty),
    rate: toPaise(l.rate) ?? 0,
    gst: Number(l.gst),
  }));
  const same = client?.state === business.state;
  const {totals} = invoiceTotals(parsed, same);
  const setLine = (i, k, v) => setLines(lines.map((l, j) => (j === i ? {...l, [k]: v} : l)));
  const make = async (e) => {
    e.preventDefault();
    setNote('');
    try {
      const made = await api('/black/books/invoices', {
        method: 'POST',
        body: {clientId, date, due: due || undefined, notes: notes || undefined, lines: parsed},
      });
      setLines([blank()]);
      setNotes('');
      onMade(made._id);
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={make} className="space-y-5">
      <p className="eyebrow">{copy.make}</p>
      <div className="grid gap-4 md:grid-cols-3">
        <Select label={copy.client} value={clientId} onChange={(e) => setClientId(e.target.value)}>
          {clients.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Field label={copy.date} type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        <Field label={copy.due} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      {lines.map((l, i) => (
        <fieldset
          key={i}
          className="grid gap-3 rounded-[18px] border border-rule p-4 md:grid-cols-[3fr_1fr_1fr_1fr_1fr_auto]"
        >
          <legend className="sr-only">Line {i + 1}</legend>
          <Field
            label={copy.line}
            required
            maxLength={200}
            value={l.desc}
            onChange={(e) => setLine(i, 'desc', e.target.value)}
          />
          <Field
            label={copy.hsn}
            inputMode="numeric"
            maxLength={8}
            value={l.hsn}
            onChange={(e) => setLine(i, 'hsn', e.target.value)}
          />
          <Field
            label={copy.qty}
            type="number"
            min="0.001"
            step="any"
            required
            value={l.qty}
            onChange={(e) => setLine(i, 'qty', e.target.value)}
          />
          <Field
            label={copy.rate}
            type="number"
            min="0"
            step="0.01"
            required
            value={l.rate}
            onChange={(e) => setLine(i, 'rate', e.target.value)}
          />
          <Select label={copy.gst} value={l.gst} onChange={(e) => setLine(i, 'gst', e.target.value)}>
            {GST.map((g) => (
              <option key={g} value={g}>
                {g}%
              </option>
            ))}
          </Select>
          {lines.length > 1 && (
            <button
              type="button"
              onClick={() => setLines(lines.filter((_, j) => j !== i))}
              className="self-end pb-3 text-sm text-muted underline underline-offset-4 hover:text-ink"
            >
              {copy.removeLine}
            </button>
          )}
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => setLines([...lines, blank()])}
        disabled={lines.length >= 30}
        className="text-sm underline underline-offset-4"
      >
        {copy.addLine}
      </button>
      <Field label={copy.notes} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <dl className="ml-auto max-w-xs space-y-1 text-sm tabular-nums">
        {[
          ['Taxable', totals.taxable],
          ...(!same
            ? [['IGST', totals.igst]]
            : [
                ['CGST', totals.cgst],
                ['SGST', totals.sgst],
              ]),
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-6">
            <dt className="text-muted">{k}</dt>
            <dd>{rs(v)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-6 border-t border-rule pt-2 font-medium">
          <dt>Total</dt>
          <dd>{rs(totals.total)}</dd>
        </div>
      </dl>
      <Note note={note} />
      <Button type="submit" icon={null}>
        {copy.create}
      </Button>
    </form>
  );
}

export function Invoices() {
  const [params, setParams] = useSearchParams();
  const business = useApi('/black/books/business');
  const clients = useApi('/black/books/clients');
  const invoices = useApi('/black/books/invoices');
  const [note, setNote] = useState('');
  const id = params.get('invoice');
  if (id) return <InvoiceView id={id} onBack={() => (setParams({}), invoices.reload())} />;
  const cancel = async (invId) => {
    setNote('');
    try {
      await api(`/black/books/invoices/${invId}/cancel`, {method: 'POST'});
      invoices.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  if (!clients.data || (business.loading && !business.data)) return null;
  return (
    <div className="space-y-14">
      <p className="body -mt-2">{copy.intro}</p>
      {business.data && (
        <MakeInvoice business={business.data} clients={clients.data} onMade={(made) => setParams({invoice: made})} />
      )}
      <section className="space-y-4">
        <p className="eyebrow">{copy.list}</p>
        <Note note={note} />
        <ul className="border-t border-rule">
          {invoices.data?.length === 0 && <li className="py-4 text-muted">{copy.empty}</li>}
          {invoices.data?.map((i) => (
            <li
              key={i._id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3 text-sm"
            >
              <button onClick={() => setParams({invoice: i._id})} className="min-w-0 text-left hover:underline">
                <span className="block font-medium">
                  {i.number} · {i.client.name}
                </span>
                <span className="block text-muted">
                  {formatDay(i.date)}
                  {i.status === 'cancelled'
                    ? ` · ${copy.cancelled}`
                    : ` · ${copy.received} ${rs(i.received)} · ${copy.open} ${rs(i.totals.total - i.received)}`}
                </span>
              </button>
              <span className="flex items-center gap-4 tabular-nums">
                {rs(i.totals.total)}
                {i.status === 'issued' && !i.received && (
                  <button
                    onClick={() => cancel(i._id)}
                    className="text-muted underline underline-offset-4 hover:text-ink"
                  >
                    {copy.cancel}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <BusinessForm key={business.data?.updatedAt ?? 'new'} business={business.data} onSaved={business.reload} />
    </div>
  );
}
