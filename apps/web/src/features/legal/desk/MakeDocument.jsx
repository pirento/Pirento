// Legal → Make a document: pick a template, fill its fields, pay from the wallet and send it to every party for
// Aadhaar eSign on Digio; then the person's documents with their signing status and the signed PDF.
import {useState} from 'react';
import {DIY_TEMPLATES, diyValues} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {Field} from '../../../components/ui/Field';
import {TextArea} from '../../../components/ui/TextArea';
import {Tag} from '../../../components/ui/Tag';
import {chip} from '../../../components/ui/chip';
import {legalDesk} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {saveFile} from '../../../lib/api/binary';
import {useApi} from '../../../lib/api/useApi';
import {formatDay, inr} from '../../../lib/format';

const copy = legalDesk.make;
const titleOf = (id) => DIY_TEMPLATES.find((t) => t.id === id)?.title ?? id;

function Form({template, onSent}) {
  const [values, setValues] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (id) => (e) => setValues((v) => ({...v, [id]: e.target.value}));
  const send = async (e) => {
    e.preventDefault();
    const checked = diyValues(template, values);
    if (checked.error) return setError(checked.error);
    setBusy(true);
    setError('');
    try {
      await api('/orders/legal/diy', {method: 'POST', body: {template: template.id, values: checked.values}});
      setValues({});
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send} className="rounded-[22px] border border-rule p-6 md:p-8">
      <p className="body">{template.summary}</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {template.fields.map((f) =>
          f.long ? (
            <div key={f.id} className="md:col-span-2">
              <TextArea label={f.label} rows={3} maxLength={600} value={values[f.id] ?? ''} onChange={set(f.id)} />
            </div>
          ) : (
            <Field
              key={f.id}
              required
              label={f.label}
              type={f.date ? 'date' : 'text'}
              inputMode={f.mobile || f.number ? 'numeric' : undefined}
              maxLength={f.mobile ? 10 : 120}
              value={values[f.id] ?? ''}
              onChange={set(f.id)}
            />
          ),
        )}
      </div>
      <Button type="submit" variant="accent" className="mt-6" disabled={busy}>
        {copy.pay(inr(template.price / 100))}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm">
          ⚠ {error}
        </p>
      )}
    </form>
  );
}

function Doc({doc, reload}) {
  const [error, setError] = useState('');
  const check = async () => {
    try {
      await api(`/orders/legal/diy/${doc._id}/check`, {method: 'POST'});
      reload();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
      <span>
        {titleOf(doc.template)} · #{doc.no} · <span className="text-muted">{formatDay(doc.createdAt)}</span>
      </span>
      <span className="flex flex-wrap items-center gap-3">
        <Tag tone={doc.status === 'signed' ? 'accent' : 'rule'}>{copy.status[doc.status]}</Tag>
        {doc.status === 'signing' && (
          <Button variant="outline" icon={null} onClick={check}>
            {copy.check}
          </Button>
        )}
        {doc.status === 'signed' && (
          <Button
            variant="outline"
            icon={null}
            onClick={() => saveFile(`/orders/legal/diy/${doc._id}/file`, `${doc.template}-${doc.no}.pdf`)}
          >
            {copy.download}
          </Button>
        )}
      </span>
      {error && (
        <p role="alert" className="basis-full text-sm">
          ⚠ {error}
        </p>
      )}
    </li>
  );
}

export function MakeDocument() {
  const [pick, setPick] = useState(DIY_TEMPLATES[0].id);
  const [sent, setSent] = useState(false);
  const docs = useApi('/orders/legal/diy');
  const template = DIY_TEMPLATES.find((t) => t.id === pick);
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap gap-2" role="tablist">
        {DIY_TEMPLATES.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === pick}
            onClick={() => setPick(t.id)}
            className={chip(t.id === pick)}
          >
            {t.title}
          </button>
        ))}
      </div>
      {sent && (
        <p role="status" className="text-sm">
          {copy.sent}
        </p>
      )}
      <Form
        key={pick}
        template={template}
        onSent={() => {
          setSent(true);
          docs.reload();
        }}
      />
      <div>
        <p className="eyebrow">{copy.mine}</p>
        {docs.data?.length === 0 && <p className="body mt-4 text-muted">{copy.empty}</p>}
        <ul className="mt-4 border-t border-rule">
          {docs.data?.map((d) => (
            <Doc key={d._id} doc={d} reload={docs.reload} />
          ))}
        </ul>
      </div>
    </div>
  );
}
