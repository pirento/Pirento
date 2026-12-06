// The Legal parts of a customer's order page: a quote part (held or payable, decline), the consultation's time,
// the expert working it, the renewal date and the rating once it is done. Each shows only when it applies.
import {useState} from 'react';
import {isConsultation} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {TextArea} from '../../../components/ui/TextArea';
import {legalDesk as copy} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useApi} from '../../../lib/api/useApi';
import {formatDay} from '../../../lib/format';

const box = 'rounded-[22px] border border-rule p-6 md:p-8';
const when = (d) =>
  new Date(d).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'});

function Problem({text}) {
  return text ? (
    <p role="alert" className="mt-3 text-sm">
      ⚠ {text}
    </p>
  ) : null;
}

function Quote({order, onChange}) {
  const [error, setError] = useState('');
  const decline = async () => {
    if (!confirm(copy.quote.confirmDecline)) return;
    try {
      await api(`/orders/legal/quotes/${order.quote.id}/decline`, {method: 'POST'});
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className={box} data-reveal>
      <p className="eyebrow">{copy.quote.label(order.quote.part, order.quote.of)}</p>
      <p className="mt-4 text-lg">{order.quote.title}</p>
      {order.quote.note && <p className="body mt-2">{order.quote.note}</p>}
      <p className="mt-2 text-sm text-muted">{copy.quote.from(order.quote.fromOrderNo)}</p>
      {order.held && <p className="mt-4 text-sm">{copy.quote.held}</p>}
      {order.status === 'pending_payment' && (
        <button onClick={decline} className="mt-4 text-sm text-muted underline underline-offset-4 hover:text-ink">
          {copy.quote.decline}
        </button>
      )}
      <Problem text={error} />
    </div>
  );
}

function Consult({order, onChange}) {
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState('');
  const picking = !order.consult || moving;
  const slots = useApi(picking ? '/orders/legal/slots' : null);
  const run = async (path) => {
    setError('');
    try {
      await api(path, {method: 'POST', body: {orderId: order._id}});
      setMoving(false);
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  const move = async () => {
    await run(`/orders/legal/slots/${order.consult.slotId}/cancel`);
    setMoving(true);
  };
  return (
    <div className={box} data-reveal>
      <p className="eyebrow">{copy.consult.label}</p>
      {order.consult && !moving ? (
        <>
          <p className="mt-4 text-lg">{copy.consult.booked(when(order.consult.at), order.consult.minutes)}</p>
          <p className="mt-1 text-sm text-muted">{copy.consult.with(order.consult.with)}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href={order.consult.link} variant="accent">
              {copy.consult.join}
            </Button>
            <Button variant="outline" icon={null} onClick={move}>
              {copy.consult.move}
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted">{copy.consult.moveNote}</p>
        </>
      ) : (
        <>
          <p className="mt-4 text-sm">{copy.consult.pick}</p>
          {slots.data?.length === 0 && <p className="mt-3 text-sm text-muted">{copy.consult.none}</p>}
          <ul className="mt-4 flex flex-wrap gap-2">
            {slots.data?.map((s) => (
              <li key={s._id}>
                <button
                  onClick={() => run(`/orders/legal/slots/${s._id}/book`)}
                  className="rounded-full border border-rule px-4 py-2 text-sm hover:border-ink"
                >
                  {when(s.start)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Problem text={error} />
    </div>
  );
}

function Expert({expert}) {
  return (
    <div className={box} data-reveal>
      <p className="eyebrow">{copy.expert.label}</p>
      <p className="mt-4 text-lg">{expert.name}</p>
      <p className="text-sm text-muted">
        {[expert.title, expert.qualification, expert.registration].filter(Boolean).join(' · ')}
      </p>
      {expert.years > 0 && <p className="mt-1 text-sm text-muted">{copy.expert.years(expert.years)}</p>}
      <p className="mt-4 text-xs text-muted">{copy.expert.note}</p>
    </div>
  );
}

/** The customer's stars and comment once an order is done (a gift once a parcel arrived); the team's only. */
export function Rating({order, onChange}) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  if (order.rating) {
    return (
      <p className={`${box} text-sm`} data-reveal>
        {copy.rating.thanks(order.rating.stars)}
      </p>
    );
  }
  const send = async (e) => {
    e.preventDefault();
    try {
      await api(`/orders/${order._id}/rating`, {method: 'POST', body: {stars, comment}});
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={send} className={box} data-reveal>
      <fieldset>
        <legend className="eyebrow">{copy.rating.label}</legend>
        <div className="mt-4 flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={stars === n}
              aria-label={`${n} of 5`}
              onClick={() => setStars(n)}
              className={`size-11 rounded-full border text-sm ${n <= stars ? 'border-accent bg-accent text-on-accent' : 'border-rule'}`}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-5">
        <TextArea
          label={copy.rating.comment}
          required={false}
          rows={3}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      <Button type="submit" className="mt-5" disabled={!stars} icon={null}>
        {copy.rating.send}
      </Button>
      <p className="mt-3 text-xs text-muted">{copy.rating.note}</p>
      <Problem text={error} />
    </form>
  );
}

export function LegalOrderDesk({order, onChange}) {
  if (order.product !== 'legal') return null;
  const paid = ['paid', 'in_progress'].includes(order.status);
  return (
    <>
      {order.quote && <Quote order={order} onChange={onChange} />}
      {isConsultation(order.serviceSlug) && (paid || order.consult) && <Consult order={order} onChange={onChange} />}
      {order.expert && <Expert expert={order.expert} />}
      {order.renewsAt && (
        <div className={`${box} text-sm`} data-reveal>
          <p>{copy.renewal(formatDay(order.renewsAt))}</p>
          <Button to={`/legal/services/${order.serviceSlug}`} variant="outline" className="mt-4">
            {copy.renewAgain}
          </Button>
        </div>
      )}
      {order.status === 'completed' && <Rating order={order} onChange={onChange} />}
    </>
  );
}
