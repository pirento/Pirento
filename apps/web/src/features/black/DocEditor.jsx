// One document being made: the questions on the left (the template's, then Pirento AI's), the live preview beside
// them (marked, words cut: the server never sends the full text before payment), then paying with an e-stamp and
// Aadhaar eSign, and the finished PDF with its code.
import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, Download} from 'lucide-react';
import {PREVIEW_MARK} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {blackStudio as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';

function Preview({doc}) {
  const d = doc.draft;
  const paid = !['draft', 'paying'].includes(doc.status);
  return (
    <div className="relative overflow-hidden rounded-[18px] border border-rule bg-paper p-6 md:p-8">
      {!paid && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-around select-none"
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="-rotate-30 text-2xl font-bold tracking-widest whitespace-nowrap text-mark opacity-40 md:text-3xl"
            >
              {PREVIEW_MARK}
            </span>
          ))}
        </div>
      )}
      {!paid && <p className="mb-4 text-sm font-medium text-mark">{copy.previewNote}</p>}
      {d ? (
        <article className={`space-y-3 text-sm leading-relaxed ${paid ? '' : 'select-none'}`}>
          <h3 className="text-lg font-medium">{d.title}</h3>
          {d.paragraphs.map((p, i) => (
            <p key={i} className="break-words">
              {p}
            </p>
          ))}
        </article>
      ) : (
        <p className="text-muted">{copy.previewEmpty}</p>
      )}
    </div>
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
  useEffect(() => {
    if (d) setAnswers(d.answers ?? {});
  }, [d?._id]);
  if (doc.error) return <p className="text-muted">⚠ {doc.error.message}</p>;
  if (!d) return null;
  const draft = d.status === 'draft';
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
    <div className="space-y-8">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft aria-hidden className="size-4" /> {copy.back}
      </button>
      <h2 className="text-2xl">
        {d.title} · #{d.no}
      </h2>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-5">
          {draft ? (
            <form onSubmit={write} className="space-y-5">
              <p className="eyebrow">{copy.questions}</p>
              {d.questions.map((q) =>
                q.long ? (
                  <TextArea
                    key={q.id}
                    label={q.label}
                    required={false}
                    rows={3}
                    maxLength={1000}
                    value={answers[q.id] ?? ''}
                    onChange={(e) => setAnswers({...answers, [q.id]: e.target.value})}
                  />
                ) : (
                  <Field
                    key={q.id}
                    label={q.label}
                    inputMode={q.mobile || q.number ? 'numeric' : undefined}
                    maxLength={160}
                    value={answers[q.id] ?? ''}
                    onChange={(e) => setAnswers({...answers, [q.id]: e.target.value})}
                  />
                ),
              )}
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
        <div className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-span-7 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow">{copy.preview}</p>
            {draft && d.draft && (
              <button
                onClick={() =>
                  saveFile(`/black/docs/${id}/preview.pdf`, `preview-${d.no}.pdf`).catch((e) => setError(e.message))
                }
                className="text-sm underline underline-offset-4"
              >
                {copy.previewPdf}
              </button>
            )}
          </div>
          <Preview doc={d} />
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
        </div>
      </div>
    </div>
  );
}
