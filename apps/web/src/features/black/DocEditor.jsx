// One document being made: the questions on the left (the template's, its format's, then Pirento AI's), the page
// beside them in its fixed format, redrawn as the person types (marked, Pirento AI's words cut: the server never sends
// the full text before payment), full screen on demand, then paying with an e-stamp and Aadhaar eSign, and the PDF.
import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {ArrowLeft, Download, Expand, X} from 'lucide-react';
import {FORMATS, blackDoc, cutWords, fixedBody, layoutDoc} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {blackStudio as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';
import {Paper} from './Paper';

/** The page as it will print: the format's own lines from the answers being typed, around the body. */
function blocksFor(doc, answers) {
  const t = blackDoc(doc.template);
  if (!t) return [];
  const paid = !['draft', 'paying'].includes(doc.status);
  const fixed = fixedBody(t, answers);
  const body = fixed ? (paid ? fixed : fixed.map((p) => cutWords(p))) : (doc.draft?.paragraphs ?? []);
  return layoutDoc(t, answers, body.length ? body : [copy.previewBody], doc.paidAt);
}

function Question({q, value, onChange}) {
  const label = q.label;
  if (q.long)
    return (
      <TextArea
        label={label}
        required={false}
        rows={3}
        maxLength={1000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  if (q.choice)
    return (
      <label className="block">
        <span className="text-sm font-medium">{label}</span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3"
        >
          <option value="">{copy.pick}</option>
          {q.choice.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
    );
  return (
    <Field
      label={label}
      type={q.date ? 'date' : q.month ? 'month' : 'text'}
      inputMode={q.mobile || q.number ? 'numeric' : undefined}
      maxLength={160}
      value={value}
      onChange={(e) => onChange(q.pan ? e.target.value.toUpperCase() : e.target.value)}
    />
  );
}

function PayPanel({doc, catalogue, onDone}) {
  const price = catalogue?.docs.find((d) => d.id === doc.template)?.price ?? null;
  const needsStamp = catalogue?.docs.find((d) => d.id === doc.template)?.stamp;
  const stamps = catalogue?.stamps ?? [];
  const [pick, setPick] = useState('');
  const [sign, setSign] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const stamp = stamps.find((s) => `${s.state}|${s.value}` === pick) ?? null;
  const pay = async () => {
    setError('');
    setBusy(true);
    try {
      await api(`/black/docs/${doc._id}/pay`, {
        method: 'POST',
        body: {stamp: stamp && {state: stamp.state, value: stamp.value}, sign: sign || Boolean(stamp)},
      });
      onDone();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  if (!price) return <p className="text-muted">{copy.pay.notOnSale}</p>;
  return (
    <div className="space-y-5 rounded-[22px] border border-rule p-6">
      <p className="eyebrow">{copy.pay.title}</p>
      {needsStamp && (
        <label className="block">
          <span className="text-sm font-medium">{copy.pay.stampPick}</span>
          <select
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3"
          >
            <option value="">{copy.pay.stampNone}</option>
            {stamps.map((s) => (
              <option key={`${s.state}|${s.value}`} value={`${s.state}|${s.value}`}>
                {s.state} · {inr(s.value / 100)} stamp · {inr(s.price / 100)}
              </option>
            ))}
          </select>
          <span className="mt-2 block text-sm text-muted">
            {stamps.length ? copy.pay.stampNote : copy.pay.stampMissing}
          </span>
        </label>
      )}
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4"
          checked={sign || Boolean(stamp)}
          disabled={Boolean(stamp)}
          onChange={(e) => setSign(e.target.checked)}
        />
        {copy.pay.sign}
      </label>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>{copy.pay.price}</dt>
          <dd className="tabular-nums">{inr(price / 100)}</dd>
        </div>
        {stamp && (
          <div className="flex justify-between">
            <dt>{copy.pay.stamp}</dt>
            <dd className="tabular-nums">{inr(stamp.price / 100)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-rule pt-2 font-medium">
          <dt>{copy.pay.total}</dt>
          <dd className="tabular-nums">{inr((price + (stamp?.price ?? 0)) / 100)}</dd>
        </div>
      </dl>
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}{' '}
          <Link to="/black/dashboard/wallet" className="underline underline-offset-4">
            {copy.pay.wallet}
          </Link>
        </p>
      )}
      <Button variant="accent" icon={null} disabled={busy || !doc.draft} onClick={pay}>
        {copy.pay.button}
      </Button>
    </div>
  );
}

function Finished({doc, onDone}) {
  const [error, setError] = useState('');
  const check = async () => {
    setError('');
    try {
      await api(`/black/docs/${doc._id}/check`, {method: 'POST'});
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="space-y-4 rounded-[22px] border border-rule p-6">
      {doc.status === 'signing' && (
        <>
          <p>{copy.done.signing}</p>
          <Button variant="outline" icon={null} onClick={check}>
            {copy.done.check}
          </Button>
        </>
      )}
      {doc.status === 'ready' && (
        <>
          <p className="font-medium">{copy.done.ready}</p>
          <Button
            variant="accent"
            icon={Download}
            onClick={() => saveFile(`/black/docs/${doc._id}/file`, `${doc.code}.pdf`).catch((e) => setError(e.message))}
          >
            {copy.done.download}
          </Button>
        </>
      )}
      {doc.status === 'failed' && <p>{copy.done.failed}</p>}
      {doc.code && (
        <p className="text-sm">
          {copy.done.code}: <span className="font-medium tabular-nums">{doc.code}</span> ·{' '}
          <Link to={`/verify/${doc.code}`} className="underline underline-offset-4">
            {copy.done.verify}
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

export function DocEditor({id, catalogue, onBack}) {
  const doc = useApi(`/black/docs/${id}`);
  const d = doc.data;
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const full = useRef(null);
  useEffect(() => {
    if (d) setAnswers(d.answers ?? {});
  }, [d?._id]);
  if (doc.error) return <p className="text-muted">⚠ {doc.error.message}</p>;
  if (!d) return null;
  const draft = d.status === 'draft';
  const paid = !['draft', 'paying'].includes(d.status);
  const blocks = blocksFor(d, draft ? answers : d.answers);
  const notes = FORMATS[blackDoc(d.template)?.format]?.notes ?? [];
  const openFull = () => full.current?.showModal();
  const write = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api(`/black/docs/${id}`, {method: 'PUT', body: {answers, draft: true}});
    } catch (err) {
      setError(err.code === 'AI_OFF' ? copy.aiOff : err.message);
    }
    doc.reload();
    setBusy(false);
  };

  return (
    <div className="space-y-8 pb-16 lg:pb-0">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft aria-hidden className="size-4" /> {copy.back}
      </button>
      <h2 className="text-2xl">
        {d.title} · #{d.no}
      </h2>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-5 xl:col-span-4">
          {draft ? (
            <form onSubmit={write} className="space-y-5">
              <p className="eyebrow">{copy.questions}</p>
              {d.questions.map((q) => (
                <Question
                  key={q.id}
                  q={q}
                  value={answers[q.id] ?? ''}
                  onChange={(v) => setAnswers((a) => ({...a, [q.id]: v}))}
                />
              ))}
              {error && (
                <p role="alert" className="text-sm">
                  ⚠ {error}
                </p>
              )}
              <Button type="submit" variant="outline" icon={null} disabled={busy || d.aiLeft === 0}>
                {busy ? copy.updating : copy.update}
              </Button>
              <p className="text-sm text-muted">{copy.aiLeft(d.aiLeft)}</p>
            </form>
          ) : (
            <Finished doc={d} onDone={doc.reload} />
          )}
          {draft && d.draft && <PayPanel doc={d} catalogue={catalogue} onDone={doc.reload} />}
          <p className="text-sm text-muted">{copy.caveat}</p>
        </div>
        <div className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-span-7 lg:self-start xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow">{copy.preview}</p>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              {draft && d.draft && (
                <button
                  onClick={() =>
                    saveFile(`/black/docs/${id}/preview.pdf`, `preview-${d.no}.pdf`).catch((e) => setError(e.message))
                  }
                  className="underline underline-offset-4"
                >
                  {copy.previewPdf}
                </button>
              )}
              <button onClick={openFull} className="inline-flex items-center gap-1.5 underline underline-offset-4">
                <Expand aria-hidden className="size-4" /> {copy.fullScreen}
              </button>
            </div>
          </div>
          {!paid && <p className="text-sm font-medium text-mark">{copy.previewNote}</p>}
          <div className="max-h-[80vh] overflow-y-auto rounded-[18px] bg-stone p-3 md:p-6">
            <Paper blocks={blocks} marked={!paid} />
          </div>
          {draft && d.draft?.missing?.length > 0 && (
            <div className="text-sm">
              <p className="font-medium">{copy.missing}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                {d.draft.missing.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {notes.length > 0 && (
            <div className="text-sm">
              <p className="font-medium">{copy.notes}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                {notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <dialog
        ref={full}
        aria-label={copy.preview}
        onClick={(e) => e.target === full.current && full.current.close()}
        className="m-0 h-dvh max-h-dvh w-full max-w-none bg-stone p-0 text-ink backdrop:bg-inverse/40"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-rule bg-paper px-4 py-3">
          <p className="truncate font-medium">{d.title}</p>
          <button
            onClick={() => full.current?.close()}
            aria-label={copy.close}
            className="inline-flex size-10 items-center justify-center rounded-full border border-rule"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className="px-3 py-6 md:px-8 md:py-10">
          {!paid && <p className="mx-auto mb-4 max-w-[52rem] text-sm font-medium text-mark">{copy.previewNote}</p>}
          <Paper blocks={blocks} marked={!paid} large />
        </div>
      </dialog>
      {draft &&
        createPortal(
          // On a phone the page sits below the questions, so a bar keeps it one tap away while typing.
          <button
            onClick={openFull}
            className="fixed bottom-4 left-4 z-40 inline-flex items-center justify-center gap-2 rounded-full bg-inverse px-5 py-3 text-sm font-medium text-on-inverse shadow-lg lg:hidden"
          >
            <Expand aria-hidden className="size-4" /> {copy.seePage}
          </button>,
          document.body,
        )}
    </div>
  );
}
