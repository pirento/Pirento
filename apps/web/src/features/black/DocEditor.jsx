// One document being made: the questions on the left in steps of five to seven (each party, the terms, where it is
// signed, then Pirento AI's), the page beside them in its fixed format, redrawn as the person types (marked, Pirento AI's words cut: the server never sends
// the full text before payment), full screen on demand, then paying with an e-stamp and Aadhaar eSign, and the PDF.
import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {ArrowLeft, Check, Download, Expand, X} from 'lucide-react';
import {FORMATS, STATE_NAMES, answerProblem, blackDoc, cutWords, fixedBody, layoutDoc, stepsOf} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {blackStudio as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';
import {Paper} from './Paper';
import {chip} from '../../components/ui/chip';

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
  const label = q.optional ? q.label.replace(/\s*\(optional\)$/, '') + ' (optional)' : q.label;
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
  const choices = q.choice ?? (q.state ? STATE_NAMES : null);
  if (choices)
    return (
      <label className="block">
        <span className="text-sm font-medium">{label}</span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3"
        >
          <option value="">{copy.pick}</option>
          {choices.map((c) => (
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

/** Where to open: past the form once a draft exists, else the first step with a question still to answer. */
const startAt = (d, steps) =>
  d.draft && !steps.some((s) => s.ai && s.questions.some((q) => !d.answers?.[q.id]))
    ? steps.length
    : Math.max(
        0,
        steps.findIndex((s) => s.questions.some((q) => !q.optional && !d.answers?.[q.id])),
      );

function StepBar({steps, at, onPick}) {
  return (
    <ol className="flex flex-wrap gap-2" aria-label={copy.steps}>
      {[...steps.map((s) => s.title), copy.reviewStep].map((title, i) => (
        <li key={`${title}-${i}`}>
          <button
            type="button"
            onClick={() => onPick(i)}
            aria-current={i === at ? 'step' : undefined}
            className={`inline-flex items-center gap-1.5 ${chip(i === at)}`}
          >
            {i < at && <Check aria-hidden className="size-3" />}
            {i + 1}. {title}
          </button>
        </li>
      ))}
    </ol>
  );
}

export function DocEditor({id, catalogue, onBack}) {
  const doc = useApi(`/black/docs/${id}`);
  const d = doc.data;
  const [answers, setAnswers] = useState({});
  const [at, setAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const full = useRef(null);
  const top = useRef(null);
  const t = d && blackDoc(d.template);
  const steps = t ? stepsOf(t, d.questions) : [];
  useEffect(() => {
    if (d) {
      setAnswers(d.answers ?? {});
      setAt(startAt(d, steps));
    }
  }, [d?._id]);
  useEffect(() => {
    // A new step on a phone opens where the last one ended: bring its heading back into view.
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({block: 'start'});
  }, [at]);
  if (doc.error) return <p className="text-muted">⚠ {doc.error.message}</p>;
  if (!d || at === null) return null;
  const draft = d.status === 'draft';
  const paid = !['draft', 'paying'].includes(d.status);
  const blocks = blocksFor(d, draft ? answers : d.answers);
  const notes = FORMATS[t?.format]?.notes ?? [];
  const openFull = () => full.current?.showModal();
  const step = steps[at] ?? null;
  // The last step the person fills before the body is written: Pirento AI's step comes only after a first draft.
  const writes = step && (step.ai || !steps[at + 1] || steps[at + 1].ai);
  const go = (i) => {
    setError('');
    setAt(Math.max(0, Math.min(i, steps.length)));
  };
  const save = async (e) => {
    e.preventDefault();
    setError('');
    for (const q of step.questions) {
      const problem = answerProblem(q, answers[q.id]);
      if (problem) return setError(problem);
    }
    setBusy(true);
    try {
      const next = await api(`/black/docs/${id}`, {method: 'PUT', body: {answers, draft: Boolean(writes)}});
      if (!writes) go(at + 1);
      else {
        const after = stepsOf(t, next.questions);
        const asks = after.findIndex((s) => s.ai && s.questions.some((q) => !next.answers?.[q.id]));
        setAt(asks >= 0 ? asks : after.length);
      }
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
            <>
              <div ref={top} className="scroll-mt-24">
                <StepBar steps={steps} at={at} onPick={go} />
              </div>
              {step ? (
                <form onSubmit={save} className="space-y-5" key={at}>
                  <div>
                    <p className="eyebrow">{copy.stepOf(at + 1, steps.length + 1)}</p>
                    <h3 className="mt-2 text-xl">{step.title}</h3>
                    {step.ai && <p className="mt-2 text-sm text-muted">{copy.aiStep}</p>}
                  </div>
                  {step.questions.map((q) => (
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
                  <div className="flex flex-wrap items-center gap-3">
                    {at > 0 && (
                      <Button type="button" variant="outline" icon={null} onClick={() => go(at - 1)}>
                        {copy.backStep}
                      </Button>
                    )}
                    <Button
                      type="submit"
                      variant={writes ? 'accent' : 'primary'}
                      icon={null}
                      disabled={busy || (writes && !fixedBody(t, answers) && d.aiLeft === 0)}
                    >
                      {busy ? (writes ? copy.updating : copy.saving) : writes ? copy.update : copy.next}
                    </Button>
                  </div>
                  {writes && !fixedBody(t, answers) && <p className="text-sm text-muted">{copy.aiLeft(d.aiLeft)}</p>}
                </form>
              ) : (
                <div className="space-y-4">
                  <p className="eyebrow">{copy.stepOf(steps.length + 1, steps.length + 1)}</p>
                  <h3 className="text-xl">{copy.reviewStep}</h3>
                  <p className="text-sm text-muted">{d.draft ? copy.reviewNote : copy.reviewEmpty}</p>
                  <Button type="button" variant="outline" icon={null} onClick={() => go(0)}>
                    {copy.editAnswers}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Finished doc={d} onDone={doc.reload} />
          )}
          {draft && d.draft && !step && <PayPanel doc={d} catalogue={catalogue} onDone={doc.reload} />}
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
