// A gift order's own parts on its page: the delivery date asked for, the logo mockup to approve, the people it goes
// to (with their address links), parcels sent, trees planted with it, a rating once a parcel arrived, and a problem
// report that opens a support ticket.
import {useState} from 'react';
import {BRANDING_STEPS, STATE_NAMES} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {chip} from '../../components/ui/chip';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {formatDay} from '../../lib/format';
import {Rating} from '../legal/desk/OrderDesk';

const copy = giftoxCopy.order;
const box = 'rounded-[22px] border border-rule p-6 md:p-8';
const PAID = ['paid', 'in_progress', 'completed'];
const PROBLEMS = ['Damaged', 'Something missing', 'Wrong item', 'Not delivered', 'Other'];

const Alert = ({text}) =>
  text ? (
    <p role="alert" className="mt-3 text-sm">
      ⚠ {text}
    </p>
  ) : null;

/** Runs a call, then hands the fresh order up; shows the error on failure. */
function useAct(onChange) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (path, body) => {
    setError('');
    setBusy(true);
    try {
      await api(path, {method: body?.method ?? 'POST', body: body?.data});
      onChange();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  return {act, error, busy};
}

/** The fields of an address: shared by the buyer here and the recipient's own page. */
export function AddressFields({value, onChange, labels}) {
  const set = (k) => (e) => onChange({...value, [k]: e.target.value});
  return (
    <div className="space-y-4">
      <Field
        label={labels.address}
        placeholder={labels.addressHint}
        required
        maxLength={300}
        value={value.address}
        onChange={set('address')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={labels.pincode}
          required
          inputMode="numeric"
          maxLength={6}
          value={value.pincode}
          onChange={set('pincode')}
        />
        <label className="block">
          <span className="text-sm font-medium">
            {labels.state} <span className="text-muted">(required)</span>
          </span>
          <select
            required
            value={value.state}
            onChange={set('state')}
            className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base focus:border-ink"
          >
            <option value="" disabled>
              Choose one
            </option>
            {STATE_NAMES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

function Branding({order, onChange}) {
  const {act, error, busy} = useAct(onChange);
  const [note, setNote] = useState('');
  const step = order.branding.step;
  const at = BRANDING_STEPS.findIndex((s) => s.id === step);
  return (
    <div className={box} data-reveal>
      <p className="eyebrow">{copy.branding}</p>
      <ol className="mt-5 space-y-2 text-sm">
        {BRANDING_STEPS.map((s, i) => (
          <li key={s.id} className={i <= at ? '' : 'text-muted'}>
            {i < at ? '✓' : i === at ? '→' : '·'} {s.label}
          </li>
        ))}
      </ol>
      <p className="mt-5 text-sm">{copy.brandingSteps[step]}</p>
      {step === 'review' && (
        <div className="mt-5 space-y-4">
          <Button
            variant="accent"
            icon={null}
            disabled={busy}
            onClick={() => act(`/orders/${order._id}/branding/approve`)}
          >
            {copy.approve}
          </Button>
          <TextArea
            label={copy.change}
            required={false}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            variant="outline"
            icon={null}
            disabled={busy || note.trim().length < 3}
            onClick={() => act(`/orders/${order._id}/branding/changes`, {data: {note}})}
          >
            {copy.askChange}
          </Button>
        </div>
      )}
      <Alert text={error} />
    </div>
  );
}

function Recipient({order, r, onChange}) {
  const {act, error, busy} = useAct(onChange);
  const [open, setOpen] = useState(false);
  const [a, setA] = useState({address: '', pincode: '', state: ''});
  const paid = PAID.includes(order.status);
  return (
    <li className="border-b border-rule py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="min-w-0">
          <span className="block font-medium">{r.name}</span>
          <span className="block text-sm text-muted">
            {copy.status[r.status]}
            {r.status === 'address' && r.linkSent && ` · ${copy.linkSent}`}
            {r.status !== 'address' && r.pincode && ` · ${r.pincode}`}
          </span>
        </span>
        {r.status === 'address' && (
          <span className="flex flex-wrap gap-3 text-sm">
            {paid && (
              <button
                disabled={busy}
                onClick={() => act(`/orders/${order._id}/recipients/${r._id}/resend`)}
                className="underline underline-offset-4 hover:text-muted"
              >
                {copy.resend}
              </button>
            )}
            <button
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className="underline underline-offset-4 hover:text-muted"
            >
              {copy.fill}
            </button>
          </span>
        )}
      </div>
      {open && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            act(`/orders/${order._id}/recipients/${r._id}`, {method: 'PUT', data: a});
          }}
        >
          <AddressFields value={a} onChange={setA} labels={copy} />
          <Button type="submit" variant="outline" icon={null} className="mt-4" disabled={busy}>
            {copy.save}
          </Button>
        </form>
      )}
      <Alert text={error} />
    </li>
  );
}

function Problem({order, onChange}) {
  const [what, setWhat] = useState('');
  const [note, setNote] = useState('');
  const {act, error, busy} = useAct(onChange);
  if (order.problem) {
    return (
      <p className={`${box} text-sm`} data-reveal>
        {copy.reported(order.problem.ticketNo)}
      </p>
    );
  }
  return (
    <form
      className={box}
      data-reveal
      onSubmit={(e) => {
        e.preventDefault();
        act(`/orders/${order._id}/problem`, {data: {what, note}});
      }}
    >
      <p className="eyebrow">{copy.problem}</p>
      <p className="mt-3 text-sm text-muted">{copy.problemNote}</p>
      <fieldset className="mt-5">
        <legend className="text-sm font-medium">{copy.what}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {PROBLEMS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={what === p}
              onClick={() => setWhat(p)}
              className={chip(what === p)}
            >
              {p}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-5">
        <TextArea
          label={copy.tellUs}
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <Button
        type="submit"
        variant="outline"
        icon={null}
        className="mt-5"
        disabled={busy || !what || note.trim().length < 5}
      >
        {copy.report}
      </Button>
      <Alert text={error} />
    </form>
  );
}

/** The side panel parts of a Giftox order; nothing for other products. */
export function GiftOrder({order, onChange}) {
  if (order.product !== 'giftox') return null;
  const paid = PAID.includes(order.status);
  const parcels = order.parcels ?? [];
  const people = order.recipients ?? [];
  const sent = parcels.filter((p) => p.awb).length;
  const arrived = parcels.some((p) => p.status === 'delivered');
  return (
    <>
      {order.intake?.deliverOn && (
        <p className={`${box} text-sm`} data-reveal>
          {copy.when(formatDay(order.intake.deliverOn))}
        </p>
      )}
      {order.branding && paid && <Branding order={order} onChange={onChange} />}
      {people.length > 0 && (
        <div className={box} data-reveal>
          <p className="eyebrow">{copy.recipients}</p>
          <p className="mt-3 text-sm text-muted">
            {paid ? copy.parcels(sent, people.filter((r) => r.status !== 'cancelled').length) : copy.waitingNote}
          </p>
          <ul className="mt-4 max-h-[28rem] overflow-y-auto border-t border-rule">
            {people.map((r) => (
              <Recipient key={r._id} order={order} r={r} onChange={onChange} />
            ))}
          </ul>
        </div>
      )}
      {paid && (
        <div className={box} data-reveal>
          <p className="eyebrow">{copy.trees}</p>
          {order.trees?.length ? (
            <ul className="mt-4 space-y-1 text-sm">
              {order.trees.map((t) => (
                <li key={t._id}>{copy.tree(t.quantity ?? 1, `PF-${t.orderNo}`)}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">{copy.treesNote}</p>
          )}
          <Button to={`/checkout/green-donate?giftFor=${order._id}`} variant="outline" className="mt-5">
            {copy.plant}
          </Button>
        </div>
      )}
      {(order.status === 'completed' || arrived) && <Rating order={order} onChange={onChange} />}
      {paid && <Problem order={order} onChange={onChange} />}
    </>
  );
}
