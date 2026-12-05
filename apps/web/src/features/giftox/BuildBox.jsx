// Giftox → Build a box: choose 2 to 8 of the team's items, how many boxes, the address and message; priced again on
// the server from the items and the packing fee.
import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {CUSTOM_BOX, GIFTOX, customBoxOf, serviceQuestions} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {inr} from '../../lib/format';
import {Question} from '../orders/Question';
import {savedRef} from '../orders/helpers';
import {useGiftShop} from './shop';

const copy = giftoxCopy.build;
const questions = serviceQuestions({...CUSTOM_BOX, product: 'giftox'});

export function BuildBox() {
  const shop = useGiftShop();
  const navigate = useNavigate();
  const [qty, setQty] = useState({});
  const [boxes, setBoxes] = useState(1);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (shop.items.length === 0) return <p className="text-muted">{copy.empty}</p>;

  const chosen = Object.entries(qty)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({id, qty: n}));
  const items = shop.items.map((i) => ({...i, active: true}));
  const built = customBoxOf(items, chosen, shop.customFee);
  const set = (id, n) => setQty({...qty, [id]: Math.max(0, Math.min(GIFTOX.customQty, n))});
  const place = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const order = await api('/orders/giftox/custom', {
        method: 'POST',
        body: {items: chosen, quantity: boxes, intake: answers, ref: savedRef()},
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
        <ul className="grid gap-3 sm:grid-cols-2">
          {shop.items.map((i) => {
            const n = qty[i.id] ?? 0;
            const out = i.left === 0;
            return (
              <li key={i.id} className={`flex flex-col rounded-[18px] border p-5 ${n ? 'border-ink' : 'border-rule'}`}>
                <span className="font-medium">{i.name}</span>
                {i.about && <span className="mt-1 text-sm text-muted">{i.about}</span>}
                <span className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <span className="tabular-nums">{inr(i.price / 100)}</span>
                  {out ? (
                    <span className="text-sm text-muted">{giftoxCopy.soldOut}</span>
                  ) : n === 0 ? (
                    <button
                      type="button"
                      onClick={() => set(i.id, 1)}
                      className="rounded-full border border-rule px-4 py-1.5 text-sm hover:border-ink"
                    >
                      {copy.add}
                    </button>
                  ) : (
                    <span className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`One less ${i.name}`}
                        onClick={() => set(i.id, n - 1)}
                        className="size-9 rounded-full border border-rule hover:border-ink"
                      >
                        −
                      </button>
                      <span className="w-5 text-center tabular-nums" aria-live="polite">
                        {n}
                      </span>
                      <button
                        type="button"
                        aria-label={`One more ${i.name}`}
                        onClick={() => set(i.id, n + 1)}
                        className="size-9 rounded-full border border-rule hover:border-ink"
                      >
                        +
                      </button>
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <Field
          label={copy.boxes}
          type="number"
          min={1}
          max={10}
          value={boxes}
          onChange={(e) => setBoxes(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
        />
        {questions.map((q) => (
          <Question key={q.id} q={q} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({...a, [q.id]: v}))} />
        ))}
      </div>

      <aside className="h-fit rounded-[22px] border border-accent p-6 md:p-8 lg:sticky lg:top-24 lg:col-span-5">
        <p className="eyebrow">{CUSTOM_BOX.category}</p>
        <h3 className="mt-3 text-2xl">{CUSTOM_BOX.name}</h3>
        <ul className="mt-5 space-y-1 text-sm">
          {chosen.map((c) => {
            const i = shop.items.find((x) => x.id === c.id);
            return (
              <li key={c.id} className="flex justify-between gap-4">
                <span>
                  {i.name} × {c.qty}
                </span>
                <span className="tabular-nums">{inr((i.price * c.qty) / 100)}</span>
              </li>
            );
          })}
          {shop.customFee > 0 && (
            <li className="flex justify-between gap-4 text-muted">
              <span>{copy.fee}</span>
              <span className="tabular-nums">{inr(shop.customFee / 100)}</span>
            </li>
          )}
        </ul>
        <div className="mt-5 flex items-baseline justify-between gap-4 border-t border-rule pt-5">
          <span className="text-muted">
            {copy.total}
            {boxes > 1 && ` · ${boxes} ×`}
          </span>
          <span className="num">{built.total ? inr((built.total * boxes) / 100) : '—'}</span>
        </div>
        {built.error && chosen.length > 0 && <p className="mt-4 text-sm text-muted">{built.error}</p>}
        {error && (
          <p role="alert" className="mt-4 text-sm">
            ⚠ {error}
          </p>
        )}
        <Button type="submit" variant="accent" className="mt-6 w-full justify-center" disabled={busy || !built.lines}>
          {copy.place}
        </Button>
        <p className="mt-4 text-sm text-muted">{copy.intro(GIFTOX.customMin, GIFTOX.customMax)}</p>
      </aside>
    </form>
  );
}
