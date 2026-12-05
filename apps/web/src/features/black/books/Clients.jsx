// Black → Clients: the people and companies a person bills, and each one's statement of account (invoices, money
// matched against them, the running balance), to print or download as CSV.
import {useState} from 'react';
import {STATE_NAMES} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {blackBooks} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {formatDay} from '../../../lib/format';
import {Note, Select, rs} from './ui';

const copy = blackBooks.clients;
const EMPTY = {name: '', gstin: '', state: '', address: '', email: '', phone: ''};

function ClientForm({client, onSaved}) {
  const [f, setF] = useState({...EMPTY, ...client});
  const [note, setNote] = useState('');
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  const save = async (e) => {
    e.preventDefault();
    setNote('');
    try {
      const body = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, f[k] || undefined]));
      const saved = await api(client?._id ? `/black/books/clients/${client._id}` : '/black/books/clients', {
        method: client?._id ? 'PUT' : 'POST',
        body,
      });
      if (!client?._id) setF(EMPTY);
      onSaved(saved);
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={copy.fields.name} required maxLength={120} value={f.name} onChange={set('name')} />
        <Field label={copy.fields.gstin} maxLength={15} value={f.gstin ?? ''} onChange={set('gstin')} />
        <Select label={copy.fields.state} value={f.state ?? ''} onChange={set('state')}>
          <option value="">—</option>
          {STATE_NAMES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Field label={copy.fields.email} type="email" maxLength={160} value={f.email ?? ''} onChange={set('email')} />
        <Field label={copy.fields.phone} type="tel" maxLength={20} value={f.phone ?? ''} onChange={set('phone')} />
        <Field label={copy.fields.address} maxLength={400} value={f.address ?? ''} onChange={set('address')} />
      </div>
      <Note note={note} />
      <Button type="submit" variant="outline" icon={null}>
        {copy.save}
      </Button>
    </form>
  );
}

function csvOf(name, rows) {
  const q = (v) => `"${String(v).replaceAll('"', '""')}"`;
  const body = [
    ['Date', 'Details', 'Billed', 'Received', 'Balance'],
    ...rows.map((r) => [r.date, r.what, r.debit / 100, r.credit / 100, r.balance / 100]),
  ];
  const url = URL.createObjectURL(new Blob([body.map((r) => r.map(q).join(',')).join('\n')], {type: 'text/csv'}));
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: `${name.replace(/\W+/g, '-')}-statement.csv`,
  });
  a.click();
  URL.revokeObjectURL(url);
}

function Statement({client, onClose, onSaved}) {
  const {data} = useApi(`/black/books/clients/${client._id}/statement`);
  const [editing, setEditing] = useState(false);
  return (
    <div className="space-y-6 rounded-[22px] border border-rule p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{copy.statement}</p>
          <h3 className="mt-2 text-xl">{client.name}</h3>
          <p className="text-sm text-muted">
            {client.state}
            {client.gstin && ` · GSTIN ${client.gstin}`}
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-4 text-sm">
          <button onClick={() => setEditing(!editing)} className="underline underline-offset-4">
            {copy.edit}
          </button>
          {data?.rows.length > 0 && (
            <button onClick={() => csvOf(client.name, data.rows)} className="underline underline-offset-4">
              {copy.csv}
            </button>
          )}
          <button onClick={onClose} className="text-muted underline underline-offset-4 hover:text-ink">
            Close
          </button>
        </div>
      </div>
      {editing && <ClientForm client={client} onSaved={(c) => (setEditing(false), onSaved(c))} />}
      {data && (
        <>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            {[
              [copy.billed, data.billed],
              [copy.received, data.received],
              [copy.balance, data.balance],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="mt-1 text-lg tabular-nums">{rs(v)}</dd>
              </div>
            ))}
          </dl>
          {data.rows.length === 0 ? (
            <p className="text-muted">{copy.noRows}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm tabular-nums">
                <thead className="border-b border-rule text-left text-muted">
                  <tr>
                    <th className="py-2 pr-3 font-normal">Date</th>
                    <th className="py-2 pr-3 font-normal">Details</th>
                    <th className="py-2 pr-3 text-right font-normal">{copy.billed}</th>
                    <th className="py-2 pr-3 text-right font-normal">{copy.received}</th>
                    <th className="py-2 text-right font-normal">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r, n) => (
                    <tr key={n} className="border-b border-rule">
                      <td className="py-2 pr-3">{formatDay(r.date)}</td>
                      <td className="py-2 pr-3">{r.what}</td>
                      <td className="py-2 pr-3 text-right">{r.debit ? rs(r.debit) : ''}</td>
                      <td className="py-2 pr-3 text-right">{r.credit ? rs(r.credit) : ''}</td>
                      <td className="py-2 text-right">{rs(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function Clients() {
  const clients = useApi('/black/books/clients');
  const [open, setOpen] = useState(null);
  const shown = clients.data?.find((c) => c._id === open);
  return (
    <div className="space-y-14">
      <p className="body -mt-2">{copy.intro}</p>
      {shown && <Statement key={shown._id} client={shown} onClose={() => setOpen(null)} onSaved={clients.reload} />}
      <ul className="border-t border-rule">
        {clients.data?.length === 0 && <li className="py-4 text-muted">{copy.empty}</li>}
        {clients.data?.map((c) => (
          <li key={c._id} className="border-b border-rule">
            <button
              onClick={() => setOpen(c._id)}
              className="flex w-full flex-wrap justify-between gap-3 py-3 text-left text-sm hover:underline"
            >
              <span className="font-medium">{c.name}</span>
              <span className="text-muted">
                {c.state}
                {c.gstin && ` · ${c.gstin}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <section className="space-y-4">
        <p className="eyebrow">{copy.add}</p>
        <ClientForm onSaved={(c) => (clients.reload(), setOpen(c._id))} />
      </section>
    </div>
  );
}
