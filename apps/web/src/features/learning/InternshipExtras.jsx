// The extras on a running or finished internship. Intern side: the offer letter (Aadhaar eSign on Digio), weekly
// reports, the experience letter and a rating of the company. Team side: reviewing reports, rating the intern and,
// for the company, paying a month's stipend from its wallet.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {Tag} from '../../components/ui/Tag';
import {internGrowth} from '../../data/site';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';
import {inr} from '../../lib/format';

const copy = internGrowth.internship;

function useRun(onChange) {
  const [error, setError] = useState('');
  const run = async (fn) => {
    setError('');
    try {
      await fn();
      onChange?.();
    } catch (err) {
      setError(err.message);
    }
  };
  const note = error ? (
    <p role="alert" className="mt-2 text-sm">
      ⚠ {error}
    </p>
  ) : null;
  return [run, note];
}

function Stars({onPick}) {
  return (
    <span className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onPick(n)}
          aria-label={`${n} of 5`}
          className="size-9 rounded-full border border-rule text-sm hover:border-ink"
        >
          {n}
        </button>
      ))}
    </span>
  );
}

/** The intern's side, shown under an application from the offer on. */
export function InternExtras({a, onChange}) {
  const [run, note] = useRun(onChange);
  const [week, setWeek] = useState(String((a.reports?.length ?? 0) + 1));
  const [text, setText] = useState('');
  const base = `/learning/applications/${a._id}`;
  return (
    <div className="mt-4 space-y-5 text-sm">
      {['offered', 'accepted'].includes(a.status) && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium">{copy.offerLetter}</span>
          {!a.offerLetter?.docId ? (
            <Button
              variant="outline"
              icon={null}
              onClick={() => run(() => api(`${base}/offer-letter`, {method: 'POST'}))}
            >
              {copy.sign}
            </Button>
          ) : a.offerLetter.signedAt ? (
            <>
              <Tag tone="accent">{copy.signed}</Tag>
              <button onClick={() => saveFile(`${base}/offer-letter/file`, 'offer-letter.pdf')} className="underline">
                {copy.download}
              </button>
            </>
          ) : (
            <button
              onClick={() => run(() => api(`${base}/offer-letter/check`, {method: 'POST'}))}
              className="underline"
            >
              {copy.check}
            </button>
          )}
        </div>
      )}
      {a.status === 'accepted' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api(`${base}/reports`, {method: 'POST', body: {week: Number(week), text}});
              setText('');
            });
          }}
          className="space-y-3"
        >
          <p className="font-medium">{copy.reports}</p>
          {a.reports?.map((r) => (
            <p key={r._id} className="flex flex-wrap items-center gap-2">
              {copy.week} {r.week} <Tag tone={r.status === 'redo' ? 'accent' : 'rule'}>{r.status}</Tag>
              {r.feedback && <span className="text-muted">{r.feedback}</span>}
            </p>
          ))}
          <div className="w-28">
            <Field label={copy.week} inputMode="numeric" value={week} onChange={(e) => setWeek(e.target.value)} />
          </div>
          <TextArea
            label={copy.report}
            rows={3}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="submit" icon={null}>
            {copy.sendReport}
          </Button>
        </form>
      )}
      {a.status === 'completed' && (
        <div className="flex flex-wrap items-center gap-4">
          <button onClick={() => saveFile(`${base}/experience-letter`, 'experience-letter.pdf')} className="underline">
            {copy.experience}
          </button>
          {a.rating?.byIntern ? (
            <span className="text-muted">{copy.rated(a.rating.byIntern.stars)}</span>
          ) : (
            <span className="flex items-center gap-3">
              {copy.rate}
              <Stars onPick={(stars) => run(() => api(`${base}/rating`, {method: 'POST', body: {stars}}))} />
            </span>
          )}
        </div>
      )}
      {note}
    </div>
  );
}

/** The team's side, under a row in the pipeline. `company`: the company's own pipeline (it may pay stipends). */
export function TeamExtras({a, base, company, onChange}) {
  const [run, note] = useRun(onChange);
  const [month, setMonth] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7));
  const [amount, setAmount] = useState('');
  const one = `${base}/${a._id}`;
  const waiting = a.reports?.filter((r) => r.status === 'submitted') ?? [];
  return (
    <div className="space-y-5 text-sm">
      {a.reports?.length > 0 && (
        <div className="space-y-3">
          <p className="font-medium">{copy.reports}</p>
          {a.reports.map((r) => (
            <div key={r._id} className="rounded-[14px] border border-rule p-4">
              <p className="flex items-center gap-2">
                {copy.week} {r.week} <Tag tone={r.status === 'submitted' ? 'accent' : 'rule'}>{r.status}</Tag>
              </p>
              <p className="mt-2 whitespace-pre-wrap">{r.text}</p>
              {r.status === 'submitted' && (
                <div className="mt-3 flex gap-3">
                  {['approved', 'redo'].map((status) => (
                    <button
                      key={status}
                      onClick={() =>
                        run(() => api(`${one}/reports/${r._id}`, {method: 'PATCH', body: {status, feedback: ''}}))
                      }
                      className="underline"
                    >
                      {status === 'approved' ? copy.approve : copy.redo}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {waiting.length > 0 && <p className="text-muted">{waiting.length} waiting</p>}
        </div>
      )}
      {company && ['accepted', 'completed'].includes(a.status) && (
        <div>
          <p className="font-medium">{copy.stipend}</p>
          {a.stipends?.map((s) => (
            <p key={s.month} className="text-muted">
              {copy.paid(s.month, inr(s.amount / 100))}
            </p>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => api(`${one}/stipend`, {method: 'POST', body: {month, amountRupees: Number(amount)}}));
            }}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <div className="w-40">
              <Field label={copy.month} type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
            <div className="w-36">
              <Field
                label={copy.amount}
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <Button type="submit" icon={null} disabled={!Number(amount)}>
              {copy.pay}
            </Button>
          </form>
        </div>
      )}
      {a.status === 'completed' &&
        (a.rating?.byCompany ? (
          <p className="text-muted">{copy.rated(a.rating.byCompany.stars)}</p>
        ) : (
          <p className="flex items-center gap-3">
            {copy.rateIntern}
            <Stars onPick={(stars) => run(() => api(`${one}/rating`, {method: 'POST', body: {stars}}))} />
          </p>
        ))}
      {note}
    </div>
  );
}
