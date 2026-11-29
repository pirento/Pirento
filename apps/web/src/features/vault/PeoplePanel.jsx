// The legacy page's people and messages: nominees beyond the Bharat ID one (each may back up another), trusted
// contacts asked whether the owner is well when reminders go unanswered, an SMS telling one of them they were named,
// and sealed messages opened only by the chosen nominee after release.
import {useState} from 'react';
import {BHARAT_ID_NOMINEE, PERSON_RELATIONS, personProblem} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Label} from '../../components/ui/Heading';
import {TextArea} from '../../components/ui/TextArea';
import {vaultCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDay} from '../../lib/format';
import {shown, useUnlock} from './unlock';

const copy = vaultCopy.people;
const box = 'rounded-[22px] border border-rule p-6 md:p-8';
const select = 'mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3';
const EMPTY = {role: 'nominee', name: '', relation: PERSON_RELATIONS[0], mobile: '', backupFor: ''};

function Problem({text}) {
  return text ? (
    <p role="alert" className="mt-3 text-sm">
      ⚠ {text}
    </p>
  ) : null;
}

function PersonForm({nominees, onSaved}) {
  const guard = useUnlock();
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  const save = async (e) => {
    e.preventDefault();
    const problem = personProblem(f);
    if (problem) return setError(problem);
    setError('');
    try {
      await guard((headers) =>
        api('/vault/people', {method: 'POST', headers, body: {...f, backupFor: f.backupFor || null}}),
      );
      setF(EMPTY);
      onSaved();
    } catch (err) {
      setError(shown(err));
    }
  };
  return (
    <form onSubmit={save} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="text-sm font-medium">{copy.add}</span>
        <select value={f.role} onChange={set('role')} className={select}>
          {Object.entries(copy.role).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Field label={copy.name} required maxLength={80} value={f.name} onChange={set('name')} />
      <label className="block">
        <span className="text-sm font-medium">{copy.relation}</span>
        <select value={f.relation} onChange={set('relation')} className={select}>
          {PERSON_RELATIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <Field
        label={copy.mobile}
        required
        inputMode="numeric"
        maxLength={10}
        value={f.mobile}
        onChange={(e) => setF((x) => ({...x, mobile: e.target.value.replace(/\D/g, '')}))}
      />
      {f.role === 'nominee' && (
        <label className="block sm:col-span-2">
          <span className="text-sm font-medium">{copy.backup}</span>
          <select value={f.backupFor} onChange={set('backupFor')} className={select}>
            <option value="">{copy.noBackup}</option>
            {nominees.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" icon={null}>
          {copy.save}
        </Button>
        <Problem text={error} />
      </div>
    </form>
  );
}

export function People() {
  const guard = useUnlock();
  const list = useApi('/vault/people');
  const [error, setError] = useState('');
  const d = list.data;
  const nominees = d
    ? [
        {id: BHARAT_ID_NOMINEE, name: vaultCopy.split.bharat(d.bharatIdNominee?.name)},
        ...d.people.filter((p) => p.role === 'nominee').map((p) => ({id: p._id, name: p.name})),
      ]
    : [];
  const nameOf = (id) => nominees.find((n) => n.id === id)?.name;
  const run = async (path, method) => {
    setError('');
    try {
      await guard((headers) => api(path, {method, headers}));
      list.reload();
    } catch (err) {
      setError(shown(err));
    }
  };
  return (
    <section className={box} data-reveal>
      <Label n={3}>{copy.label}</Label>
      <p className="mt-4 text-sm text-muted">{copy.intro}</p>
      {d && <p className="mt-2 text-xs text-muted">{copy.limit(d.limits.nominee, d.limits.trusted)}</p>}
      <ul className="mt-4 text-sm">
        {d?.people.map((p) => (
          <li key={p._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
            <span className="min-w-0">
              <span className="font-medium">{p.name}</span>
              <span className="text-muted">
                {' '}
                · {p.relation} · {copy.role[p.role]} · {p.mobile}
              </span>
              {p.backupFor && <span className="block text-xs text-muted">↳ {nameOf(p.backupFor)}</span>}
            </span>
            <span className="flex flex-wrap items-center gap-3">
              {p.informedAt ? (
                <span className="text-xs text-muted">{copy.informed(formatDay(p.informedAt))}</span>
              ) : (
                <button onClick={() => run(`/vault/people/${p._id}/inform`, 'POST')} className="underline">
                  {copy.inform}
                </button>
              )}
              <button onClick={() => run(`/vault/people/${p._id}`, 'DELETE')} className="text-muted underline">
                {copy.remove}
              </button>
            </span>
          </li>
        ))}
      </ul>
      <Problem text={error} />
      {d && <PersonForm nominees={nominees} onSaved={list.reload} />}
    </section>
  );
}

export function Messages() {
  const guard = useUnlock();
  const list = useApi('/vault/messages');
  const people = useApi('/vault/people');
  const files = useApi('/vault/files');
  const [f, setF] = useState({to: 'all', title: '', body: '', fileId: ''});
  const [open, setOpen] = useState({});
  const [error, setError] = useState('');
  const m = vaultCopy.messages;
  const set = (k) => (e) => setF((x) => ({...x, [k]: e.target.value}));
  const targets = [
    {id: 'all', name: m.all},
    {id: BHARAT_ID_NOMINEE, name: vaultCopy.split.bharat(people.data?.bharatIdNominee?.name)},
    ...(people.data?.people ?? []).filter((p) => p.role === 'nominee').map((p) => ({id: p._id, name: p.name})),
  ];
  const run = async (fn) => {
    setError('');
    try {
      return await guard(fn);
    } catch (err) {
      setError(shown(err));
    }
  };
  const save = async (e) => {
    e.preventDefault();
    const ok = await run((headers) =>
      api('/vault/messages', {method: 'POST', headers, body: {...f, fileId: f.fileId || null}}),
    );
    if (ok) {
      setF({to: 'all', title: '', body: '', fileId: ''});
      list.reload();
    }
  };
  const read = async (id) => {
    const full = await run((headers) => api(`/vault/messages/${id}`, {headers}));
    if (full) setOpen((o) => ({...o, [id]: full.body}));
  };
  const remove = async (id) => {
    if (await run((headers) => api(`/vault/messages/${id}`, {method: 'DELETE', headers}))) list.reload();
  };
  return (
    <section className={box} data-reveal>
      <Label n={4}>{m.label}</Label>
      <p className="mt-4 text-sm text-muted">{m.intro}</p>
      {list.data?.length === 0 && <p className="mt-4 text-sm">{m.empty}</p>}
      <ul className="mt-4 text-sm">
        {list.data?.map((msg) => (
          <li key={msg._id} className="border-b border-rule py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                <span className="font-medium">{msg.title}</span>
                <span className="text-muted"> · {targets.find((t) => t.id === msg.to)?.name ?? m.all}</span>
              </span>
              <span className="flex gap-3">
                <button onClick={() => read(msg._id)} className="underline">
                  {m.open}
                </button>
                <button onClick={() => remove(msg._id)} className="text-muted underline">
                  {m.remove}
                </button>
              </span>
            </div>
            {open[msg._id] && <p className="mt-3 whitespace-pre-wrap">{open[msg._id]}</p>}
          </li>
        ))}
      </ul>
      <form onSubmit={save} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">{m.to}</span>
          <select value={f.to} onChange={set('to')} className={select}>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <Field label={m.title} required maxLength={120} value={f.title} onChange={set('title')} />
        <div className="sm:col-span-2">
          <TextArea label={m.body} rows={5} maxLength={5000} value={f.body} onChange={set('body')} />
        </div>
        <label className="block sm:col-span-2">
          <span className="text-sm font-medium">{m.file}</span>
          <select value={f.fileId} onChange={set('fileId')} className={select}>
            <option value="">{m.noFile}</option>
            {files.data?.files.map((file) => (
              <option key={file._id} value={file._id}>
                {file.name}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" icon={null}>
            {m.add}
          </Button>
          <Problem text={error} />
        </div>
      </form>
    </section>
  );
}
