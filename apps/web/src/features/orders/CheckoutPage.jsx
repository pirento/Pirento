// Checkout: quantity, intake questions and the server-set price.
import {useEffect, useRef, useState} from 'react';
import {Navigate, useLocation, useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {ShieldCheck} from 'lucide-react';
import {packagesOf, serviceQuestions} from '@pirento/shared';
import {PageHero} from '../../components/PageHero';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Section} from '../../components/ui/Heading';
import {useSession} from '../../lib/api/session';
import {isStaffRole} from '../admin/adminNav';
import {GuestDetails} from './GuestDetails';
import {NotFound} from '../ecosystem/NotFoundPage';
import {Question} from './Question';
import {savedRef} from './helpers';
import {api} from '../../lib/api/client';
import {inr} from '../../lib/format';
import {usePageMotion} from '../../lib/motion';
import {useApi} from '../../lib/api/useApi';
import {usePageMeta} from '../../lib/page';
import {useService} from '../../lib/prices';
import {IntakeChat} from './IntakeChat';
import {giftoxCopy} from '../../data/site';
import {leftOf, useGiftShop} from '../giftox/shop';

/** A friend's invite code remembered from their link (RouteEffects), offered in the code box. */
function savedInvite() {
  try {
    return localStorage.getItem('pirento.invite') ?? '';
  } catch {
    return '';
  }
}

export function Checkout() {
  const {slug} = useParams();
  const service = useService(slug);
  const navigate = useNavigate();
  const {pathname, search} = useLocation();
  const [params] = useSearchParams();
  const {user, ready} = useSession();
  const [answers, setAnswers] = useState({});
  const [packageId, setPackageId] = useState(params.get('package') ?? '');
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [coupon, setCoupon] = useState(() => ({code: savedInvite(), applied: null, error: ''}));
  const settings = useApi('/catalog/settings');
  // Questions tagged `fromId` start from the person's issued Bharat ID; only empty answers are filled, once.
  const holder = useApi(user && !isStaffRole(user.role) ? '/identity/me' : null);
  const filled = useRef(false);
  useEffect(() => {
    const issued = holder.data?.status === 'approved' && holder.data.sections;
    if (!issued || !service || filled.current) return;
    filled.current = true;
    const fill = {};
    for (const q of serviceQuestions(service)) {
      const v = q.fromId?.split('.').reduce((o, k) => o?.[k], issued);
      if (v) fill[q.id] = v;
    }
    setAnswers((a) => ({...fill, ...Object.fromEntries(Object.entries(a).filter(([, v]) => v !== '' && v != null))}));
  }, [holder.data, service]);
  const shop = useGiftShop(service?.product === 'giftox');
  const ref = useRef(null);
  usePageMotion(ref, [slug]);
  usePageMeta({title: `Checkout · ${service?.name ?? ''} — Pirento`});
  if (!service?.price) return <NotFound />;
  if (user && isStaffRole(user.role)) return <Navigate to="/admin" replace />;

  const packages = packagesOf(service);
  const pack = packages.find((p) => p.id === packageId) ?? packages[0];
  const questions = serviceQuestions(service);
  const paused = settings.data?.paused.includes(service.product);
  const left = leftOf(shop, slug);
  const soldOut = left !== null && left < quantity;
  // Trees planted with a gift: the donation names the buyer's gift order (checked on the server).
  const giftFor = params.get('giftFor') || undefined;
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          serviceSlug: slug,
          packageId: pack.id,
          quantity,
          intake: answers,
          ref: savedRef(),
          coupon: applied?.code,
          giftFor,
        },
      });
      navigate(`/orders/${order._id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  // Asks the server what the code takes off; the order itself is priced again on the server.
  const applyCoupon = async () => {
    const code = coupon.code.trim().toUpperCase();
    if (!code) return;
    try {
      const quote = await api(
        `/orders/coupons/${encodeURIComponent(code)}?service=${slug}&package=${pack.id}&quantity=${quantity}`,
      );
      setCoupon({code, applied: {...quote, quantity, packageId: pack.id}, error: ''});
    } catch (err) {
      setCoupon({code, applied: null, error: err.message});
    }
  };
  // A changed quantity changes the discount; ask again.
  const applied =
    !coupon.applied || (coupon.applied.quantity === quantity && coupon.applied.packageId === pack.id)
      ? coupon.applied
      : null;

  // The order summary with the package choice: beside the questions, or beside the guest details.
  const summary = (withActions) => (
    <aside className="h-fit rounded-[22px] border border-accent p-8 lg:sticky lg:top-24 lg:col-span-5" data-reveal>
      <p className="eyebrow">{service.category}</p>
      <h2 className="mt-4 text-3xl">{service.name}</h2>
      {packages.length > 1 ? (
        <fieldset className="mt-6 space-y-2">
          <legend className="text-sm font-medium">Package</legend>
          {packages.map((p) => (
            <label
              key={p.id}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-sm ${p.id === pack.id ? 'border-ink' : 'border-rule hover:border-ink'}`}
            >
              <span className="flex items-center gap-3">
                <input
                  type="radio"
                  name="package"
                  className="size-4"
                  checked={p.id === pack.id}
                  onChange={() => setPackageId(p.id)}
                />
                {p.name}
              </span>
              <span className="tabular-nums">{inr(p.price)}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {pack.deliveryTime && <p className="mt-4 text-sm text-muted">{pack.deliveryTime}</p>}
      <div className="mt-8 flex items-baseline justify-between border-t border-rule pt-6">
        <span className="text-muted">
          {service.model === 'consult' ? 'Consultation' : 'Total'}
          {quantity > 1 && ` · ${quantity} × ${inr(pack.price)}`}
        </span>
        <span className="num">{inr(pack.price * quantity)}</span>
      </div>
      {withActions && (
        <>
          <div className="mt-6 flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Field
                label="Discount code (optional)"
                value={coupon.code}
                maxLength={16}
                onChange={(e) => setCoupon({code: e.target.value, applied: null, error: ''})}
                error={coupon.error}
              />
            </div>
            <Button type="button" variant="outline" icon={null} className="mb-px" onClick={applyCoupon}>
              Apply
            </Button>
          </div>
          {applied && (
            <div className="mt-4 flex items-baseline justify-between text-sm">
              <span className="text-muted">{applied.code} · you pay</span>
              <span className="tabular-nums">
                −{inr(applied.discount / 100)} · <span className="font-medium">{inr(applied.total / 100)}</span>
              </span>
            </div>
          )}
          {error && (
            <p role="alert" className="mt-6 text-sm">
              ⚠ {error}
            </p>
          )}
          {paused && (
            <p role="status" className="mt-6 text-sm">
              Orders for this product are paused for now. Please try again later.
            </p>
          )}
          {soldOut && (
            <p role="status" className="mt-6 text-sm">
              {left === 0 ? giftoxCopy.soldOut : giftoxCopy.left(left)}
            </p>
          )}
          <Button
            type="submit"
            variant="accent"
            className="mt-8 w-full justify-center"
            disabled={busy || paused || soldOut}
          >
            {busy ? 'Placing order' : 'Continue to payment'}
          </Button>
        </>
      )}
      <p className="mt-4 flex items-center gap-2 text-xs text-muted">
        <ShieldCheck aria-hidden className="size-4" /> The price is set by Pirento, not by your browser.
      </p>
    </aside>
  );

  return (
    <div ref={ref}>
      <PageHero label="Checkout" title={`Tell us about / your ${service.product === 'black' ? 'filing' : 'matter'}.`} />
      <Section className="pt-0! md:pt-0!">
        {!ready ? null : !user ? (
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7" data-reveal>
              <GuestDetails
                product={service.product}
                next={`${pathname}${search}`}
                onPhone={(phone) => setAnswers((a) => ({...a, phone}))}
              />
            </div>
            {summary(false)}
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-10 lg:grid-cols-12">
            <div className="space-y-8 lg:col-span-7" data-reveal>
              {service.maxQty > 1 && (
                <Field
                  label={`How many ${service.unit}s? (up to ${service.maxQty})`}
                  type="number"
                  min={1}
                  max={service.maxQty}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(service.maxQty, Number(e.target.value) || 1)))}
                />
              )}
              {questions.length > 0 && (
                <IntakeChat slug={slug} onAnswers={(a) => setAnswers((prev) => ({...prev, ...a}))} />
              )}
              {questions.map((q) => (
                <Question
                  key={q.id}
                  q={q}
                  value={answers[q.id]}
                  onChange={(v) => setAnswers((a) => ({...a, [q.id]: v}))}
                />
              ))}
            </div>
            {summary(true)}
          </form>
        )}
      </Section>
    </div>
  );
}

// ── Order ────────────────────────────────────────────────────────────────

/** Vertical rail filled with accent up to the current step. */
