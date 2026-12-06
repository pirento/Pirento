// Giftox → Send to many: choose a box, upload or paste the people (a CSV), answer once for all of them and place one
// order. People without an address get a link to fill it in once it is paid. Priced again on the server.
import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {X} from 'lucide-react';
import {bulkDiscount, bulkPct, checkoutQuestions, packagesOf, recipientsFromCsv} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {TextArea} from '../../components/ui/TextArea';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {inr} from '../../lib/format';
import {useServicesFor} from '../../lib/prices';
import {Question} from '../orders/Question';
import {savedRef} from '../orders/helpers';
import {leftOf, useGiftShop} from './shop';

const copy = giftoxCopy.bulk;
const select = 'mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base focus:border-ink';

export function BulkSend() {
  const boxes = useServicesFor('giftox').filter((s) => s.price);
  const shop = useGiftShop();
  const navigate = useNavigate();
  const [slug, setSlug] = useState('');
  const [packageId, setPackageId] = useState('');
  const [text, setText] = useState('');
  const [rows, setRows] = useState([]);
  const [problems, setProblems] = useState([]);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const service = boxes.find((b) => b.slug === slug) ?? boxes[0];
  if (!service) return null;
  const packages = packagesOf(service);
  const pack = packages.find((p) => p.id === packageId) ?? packages[0];
  const questions = checkoutQuestions('giftox', service.slug, service.questions, {bulk: true});
  const full = pack.price * 100 * rows.length;
  const pct = bulkPct(shop.bulkTiers, rows.length);
  const off = bulkDiscount(full, pct);
  const left = leftOf(shop, service.slug);

  const read = (csv) => {
    const out = recipientsFromCsv(csv);
    setRows(out.rows);
    setProblems(out.problems);
  };
  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const csv = await file.text();
    setText(csv);
    read(csv);
  };
  const place = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const order = await api('/orders/giftox/bulk', {
        method: 'POST',
        body: {serviceSlug: service.slug, packageId: pack.id, recipients: rows, intake: answers, ref: savedRef()},
      });
      navigate(`/giftox/dashboard/orders/${order._id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={place} noValidate className="grid gap-10 lg:grid-cols-12">
      <div className="min-w-0 space-y-8 lg:col-span-7">
        <label className="block">
          <span className="text-sm font-medium">{copy.box}</span>
          <select value={service.slug} onChange={(e) => setSlug(e.target.value)} className={select}>
            {boxes.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name} · {inr(b.price)}
              </option>
            ))}
          </select>
        </label>
        {packages.length > 1 && (
          <label className="block">
            <span className="text-sm font-medium">Package</span>
            <select value={pack.id} onChange={(e) => setPackageId(e.target.value)} className={select}>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {inr(p.price)}
                </option>
              ))}
            </select>
          </label>
        )}

        <div>
          <p className="text-sm font-medium">{copy.upload}</p>
          <p className="mt-1 text-sm text-muted">{copy.help}</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={upload}
              className="text-sm file:mr-3 file:rounded-full file:border file:border-rule file:bg-paper file:px-4 file:py-2 file:text-ink"
            />
            <a
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(copy.sampleCsv)}`}
              download="giftox-people.csv"
              className="text-sm underline underline-offset-4"
            >
              {copy.sample}
            </a>
          </div>
        </div>
        <div>
          <TextArea
            label={copy.paste}
            required={false}
            rows={5}
            maxLength={200_000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="button" variant="outline" icon={null} className="mt-3" onClick={() => read(text)}>
            {copy.read}
          </Button>
        </div>

        {problems.length > 0 && (
          <div role="alert" className="rounded-[18px] border border-rule p-5 text-sm">
            <p className="font-medium">{copy.problems}</p>
            <ul className="mt-3 space-y-1">
              {problems.slice(0, 20).map((p) => (
                <li key={`${p.line}-${p.problem}`}>
                  {copy.line(p.line)}
                  {p.name && ` (${p.name})`}: {p.problem}
                </li>
              ))}
            </ul>
          </div>
        )}

        {rows.length > 0 && (
          <div>
            <p className="eyebrow">{copy.people(rows.length)}</p>
            <ul className="mt-4 max-h-96 overflow-y-auto border-t border-rule">
              {rows.map((r, i) => (
                <li key={`${r.mobile}-${i}`} className="flex items-center gap-4 border-b border-rule py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block truncate text-muted">
                      {r.address ? `${r.address}, ${r.pincode}` : copy.fills}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={`${copy.remove} ${r.name}`}
                    onClick={() => setRows(rows.filter((_, j) => j !== i))}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-rule hover:border-ink"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-8">
          <p className="eyebrow">{copy.forAll}</p>
          {questions.map((q) => (
            <Question key={q.id} q={q} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({...a, [q.id]: v}))} />
          ))}
        </div>
      </div>

      <aside className="h-fit rounded-[22px] border border-accent p-6 md:p-8 lg:sticky lg:top-24 lg:col-span-5">
        <p className="eyebrow">{service.category}</p>
        <h3 className="mt-3 text-2xl">{service.name}</h3>
        {shop.bulkTiers.length > 0 && (
          <div className="mt-5 text-sm">
            <p className="font-medium">{copy.tiers}</p>
            <ul className="mt-2 space-y-1 text-muted">
              {shop.bulkTiers.map((t) => (
                <li key={t.min}>{copy.tierRow(t.min, t.pct)}</li>
              ))}
            </ul>
          </div>
        )}
        <dl className="mt-6 space-y-2 border-t border-rule pt-5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              {copy.subtotal} · {rows.length} × {inr(pack.price)}
            </dt>
            <dd className="tabular-nums">{inr(full / 100)}</dd>
          </div>
          {off > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted">{copy.off(pct)}</dt>
              <dd className="tabular-nums">−{inr(off / 100)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4 pt-2">
            <dt>{copy.total}</dt>
            <dd className="num">{inr((full - off) / 100)}</dd>
          </div>
        </dl>
        {left !== null && left < rows.length && (
          <p role="status" className="mt-4 text-sm">
            {left === 0 ? giftoxCopy.soldOut : giftoxCopy.left(left)}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm">
            ⚠ {error}
          </p>
        )}
        <Button
          type="submit"
          variant="accent"
          className="mt-6 w-full justify-center"
          disabled={busy || rows.length < 2 || problems.length > 0}
        >
          {busy ? copy.placing : rows.length < 2 ? copy.min : copy.place}
        </Button>
      </aside>
    </form>
  );
}
