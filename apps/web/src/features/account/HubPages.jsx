// The Pirento dashboard's own pages: payments, receipts, orders and subscriptions across every product.
import {useRef, useState} from 'react';
import {PRODUCTS} from '@pirento/shared';
import {DashSection} from '../../components/ui/DashSection';
import {Heading} from '../../components/ui/Heading';
import {useSignedIn} from '../auth/useSignedIn';
import {OrderRow} from '../orders/OrderRow';
import {ReceiptList} from '../orders/ReceiptList';
import {useApi} from '../../lib/api/useApi';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';
import {REFERRAL, financialYear, getProduct} from '@pirento/shared';
import {hub} from '../../data/site';
import {formatDate, inr} from '../../lib/format';
import {paymentHistory} from './payments';
import {Download, FileText, Printer} from 'lucide-react';
import {api, authFetch} from '../../lib/api/client';
import {Button} from '../../components/ui/Button';
import {chip} from '../../components/ui/chip';
import {Link} from 'react-router-dom';

function HubPage({title, children}) {
  const ref = useRef(null);
  usePageMotion(ref);
  usePageMeta({title: `${title} — Pirento Ecosystem`});
  return (
    <div ref={ref} className="space-y-14">
      <header>
        <p className="eyebrow">Pirento Ecosystem · {title}</p>
        <Heading as="h1" text={title} className="mt-5 text-[clamp(2.25rem,4.4vw,3.75rem)] leading-[1.02]" />
      </header>
      {children}
    </div>
  );
}

/** A pill row to narrow a list to one product, with how many each has. */
function ProductFilter({orders, value, onChange}) {
  const used = PRODUCTS.filter((p) => orders?.some((o) => o.product === p.slug));
  if (used.length < 2) return null;
  return (
    <div role="tablist" aria-label="Product" className="no-scrollbar flex gap-2 overflow-x-auto">
      {[{slug: '', name: 'All'}, ...used].map((p) => (
        <button
          key={p.slug}
          role="tab"
          aria-selected={value === p.slug}
          onClick={() => onChange(p.slug)}
          className={`shrink-0 rounded-full border px-4 py-2 text-sm ${
            value === p.slug ? 'border-ink bg-ink text-paper' : 'border-rule hover:border-ink'
          }`}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}

export function AllOrders() {
  const {redirect, user} = useSignedIn();
  const orders = useApi(user ? '/orders' : null);
  const [product, setProduct] = useState('');
  if (redirect) return redirect;
  const shown = orders.data?.filter((o) => !product || o.product === product);
  return (
    <HubPage title="Orders">
      <DashSection
        n={1}
        id="all-orders"
        label="Every product"
        title="All your orders."
        action={<ProductFilter orders={orders.data} value={product} onChange={setProduct} />}
      >
        {orders.data && shown.length === 0 ? (
          <p className="text-muted">No orders yet.</p>
        ) : (
          <ul className="border-t border-rule">
            {shown?.map((o) => (
              <OrderRow key={o._id} order={o} showProduct />
            ))}
          </ul>
        )}
      </DashSection>
    </HubPage>
  );
}

export function AllReceipts() {
  const {redirect, user} = useSignedIn();
  const orders = useApi(user ? '/orders' : null);
  const invoices = useApi(user ? '/orders/invoices/mine' : null);
  const [product, setProduct] = useState('');
  if (redirect) return redirect;
  // Orders' invoices sit on their receipts above; these are the sales paid from the wallet.
  const sales = invoices.data?.filter((i) => i.ref && (!product || i.product === product));
  return (
    <HubPage title="Receipts">
      <DashSection
        n={1}
        id="all-receipts"
        label="Every product"
        title="Every payment, / ready to print."
        action={<ProductFilter orders={orders.data} value={product} onChange={setProduct} />}
      >
        <ReceiptList orders={orders.data?.filter((o) => !product || o.product === product)} showProduct />
      </DashSection>
      <DashSection n={2} id="wallet-invoices" label={hub.invoices.label} title={hub.invoices.heading}>
        {sales && sales.length === 0 && <p className="text-muted">{hub.invoices.empty}</p>}
        <ul className="border-t border-rule">
          {sales?.map((i) => (
            <li key={i._id} data-reveal>
              <Link to={`/invoices/${i._id}`} className="group flex items-center gap-4 border-b border-rule py-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-rule transition-colors group-hover:border-ink">
                  <FileText aria-hidden className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium group-hover:underline sm:truncate">{i.line.description}</span>
                  <span className="block text-sm text-muted">
                    {getProduct(i.product)?.name} · Invoice {i.invoiceNo} · {formatDate(i.issuedAt)}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{inr(i.amounts.total / 100)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </DashSection>
      <Spending />
    </HubPage>
  );
}

const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
// The month of the financial year (0 = April) an invoice falls in, by India's calendar.
const fyMonth = (at) => (new Date(new Date(at).getTime() + 330 * 60_000).getUTCMonth() + 9) % 12;

/** A financial year of invoices summed by month and by product, with the year as CSV or printed together. */
function Spending() {
  const now = financialYear();
  const years = [0, 1, 2].map((back) => {
    const y = Number(now.slice(0, 2)) - back;
    return `${y}-${String(y + 1).padStart(2, '0')}`;
  });
  const [fy, setFy] = useState(now);
  const [error, setError] = useState('');
  const {data} = useApi(`/orders/invoices/mine/year?fy=${fy}`);
  const live = data?.filter((i) => i.status !== 'cancelled') ?? [];
  const months = MONTHS.map(() => 0);
  const products = {};
  for (const i of live) {
    months[fyMonth(i.issuedAt)] += i.amounts.total;
    products[i.product] = (products[i.product] ?? 0) + i.amounts.total;
  }
  const total = months.reduce((a, b) => a + b, 0);
  const top = Math.max(...months, 1);
  const csv = async () => {
    setError('');
    const res = await authFetch(`/api/orders/invoices/mine/year.csv?fy=${fy}`);
    if (!res.ok) return setError('The file could not be loaded. Try again.');
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement('a'), {href: url, download: `pirento-invoices-${fy}.csv`}).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return (
    <DashSection n={3} id="spending" label={hub.spending.label} title={hub.spending.heading}>
      <div role="group" aria-label={hub.spending.year} className="flex flex-wrap gap-2">
        {years.map((y) => (
          <button key={y} type="button" aria-pressed={y === fy} onClick={() => setFy(y)} className={chip(y === fy)}>
            FY 20{y}
          </button>
        ))}
      </div>
      {data && live.length === 0 && <p className="mt-6 text-muted">{hub.spending.none}</p>}
      {live.length > 0 && (
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">{hub.spending.byMonth}</p>
            <ul className="mt-4 space-y-2">
              {MONTHS.map((m, k) => (
                <li key={m} className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 text-sm">
                  <span className="text-muted">{m}</span>
                  <span className="h-2 rounded-full bg-stone">
                    <span className="block h-2 rounded-full bg-ink" style={{width: `${(months[k] / top) * 100}%`}} />
                  </span>
                  <span className="tabular-nums">{inr(months[k] / 100)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow">{hub.spending.byProduct}</p>
            <ul className="mt-4 border-t border-rule">
              {Object.entries(products)
                .sort((a, b) => b[1] - a[1])
                .map(([slug, paise]) => (
                  <li key={slug} className="flex justify-between gap-4 border-b border-rule py-3 text-sm">
                    <span>{getProduct(slug)?.name ?? slug}</span>
                    <span className="tabular-nums">{inr(paise / 100)}</span>
                  </li>
                ))}
              <li className="flex justify-between gap-4 py-3 font-medium">
                <span>{hub.spending.total}</span>
                <span className="tabular-nums">{inr(total / 100)}</span>
              </li>
            </ul>
            <p className="mt-2 text-xs text-muted">{hub.spending.note}</p>
          </div>
        </div>
      )}
      {data?.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-5 text-sm">
          <button type="button" onClick={csv} className="inline-flex items-center gap-1.5 underline underline-offset-4">
            <Download aria-hidden className="size-4" /> {hub.spending.csv}
          </button>
          <Link
            to={`/invoices/print?fy=${fy}`}
            className="inline-flex items-center gap-1.5 underline underline-offset-4"
          >
            <Printer aria-hidden className="size-4" /> {hub.spending.print}
          </Link>
          {error && <span role="alert">⚠ {error}</span>}
        </div>
      )}
    </DashSection>
  );
}

export function AllPayments() {
  const {redirect, user} = useSignedIn();
  const wallet = useApi(user ? '/wallet?limit=500' : null);
  const orders = useApi(user ? '/orders' : null);
  if (redirect) return redirect;
  const ready = wallet.data && orders.data;
  const history = ready ? paymentHistory(wallet.data.transactions, orders.data) : [];
  return (
    <HubPage title={hub.payments.title}>
      <DashSection n={1} id="payments" label={hub.payments.label} title={hub.payments.heading}>
        {ready && history.length === 0 && <p className="text-muted">No payments yet.</p>}
        <ul className="border-t border-rule">
          {history.map((p) => (
            <li key={p.key} className="flex items-center justify-between gap-4 border-b border-rule py-4" data-reveal>
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.title}</span>
                <span className="text-sm text-muted">
                  {p.product && `${getProduct(p.product)?.name} · `}
                  {p.method} · {formatDate(p.at)}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">
                {p.direction === 'in' ? '+' : '−'}
                {inr(p.amount / 100)}
              </span>
            </li>
          ))}
        </ul>
      </DashSection>
    </HubPage>
  );
}

export function Subscriptions() {
  const {redirect} = useSignedIn();
  if (redirect) return redirect;
  return (
    <HubPage title={hub.subscriptions.title}>
      <DashSection n={1} id="subscriptions" label={hub.subscriptions.label} title={hub.subscriptions.heading}>
        <p className="max-w-2xl text-muted">{hub.subscriptions.empty}</p>
      </DashSection>
      <Passes />
      <Invite />
    </HubPage>
  );
}

/** Pirento Pass: the passes on offer and the person's own, bought from the wallet. */
function Passes() {
  const t = hub.subscriptions.pass;
  const offers = useApi('/orders/passes');
  const mine = useApi('/orders/pass/me');
  const [note, setNote] = useState('');
  const buy = async (p) => {
    if (!confirm(t.confirm(p.name, inr(p.price / 100)))) return;
    setNote('');
    try {
      await api(`/orders/pass/${p._id}/buy`, {method: 'POST'});
      setNote(t.done(p.name));
      mine.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const parts = (p) =>
    [p.ai?.name && t.gives(p.ai.name, 'Pirento AI'), p.vault?.name && t.gives(p.vault.name, 'Pirento Vault')].filter(
      Boolean,
    );
  return (
    <DashSection n={2} id="pass" label={t.label} title={t.title}>
      <p className="max-w-2xl text-muted">{t.intro}</p>
      {offers.data?.length === 0 && <p className="mt-6 text-muted">{t.none}</p>}
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {offers.data?.map((p) => (
          <li key={p._id} className="rounded-2xl border border-rule bg-paper p-6" data-reveal>
            <p className="text-2xl">{p.name}</p>
            <p className="mt-1 text-sm text-muted">{t.months(p.months)}</p>
            <ul className="mt-4 space-y-1 text-sm">
              {parts(p).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {p.vault?.name && <p className="mt-3 text-xs text-muted">{t.vaultNote}</p>}
            <Button variant="accent" className="mt-6" onClick={() => buy(p)}>
              {t.buy(inr(p.price / 100))}
            </Button>
          </li>
        ))}
      </ul>
      {note && (
        <p className="mt-6 text-sm" role="status">
          {note}
        </p>
      )}
      {mine.data?.length > 0 && (
        <div className="mt-10">
          <p className="eyebrow">{t.yours}</p>
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {mine.data.map((b) => (
              <li key={b._id} className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm">
                <span>
                  {b.name} · {t.months(b.months)}
                </span>
                <span className="text-muted">
                  {t.bought(formatDate(b.createdAt))} · {inr(b.amount / 100)}
                </span>
                {(!b.ai?.given || !b.vault?.given) && <span className="w-full text-muted">{t.waiting}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </DashSection>
  );
}

/** Customer referral: the person's invite code and link, and the codes they earned from friends' first orders. */
function Invite() {
  const t = hub.subscriptions.invite;
  const me = useApi('/orders/referral/me');
  const [copied, setCopied] = useState(false);
  const d = me.data;
  const link = d?.code ? `${window.location.origin}/?invite=${d.code}` : '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(t.share(d.code, link));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <DashSection n={3} id="invite" label={t.label} title={t.title}>
      <p className="max-w-2xl text-muted">{t.intro(REFERRAL)}</p>
      {d && !d.on && <p className="mt-6 text-muted">{t.off}</p>}
      {d?.on && (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl border border-rule p-6">
            <div className="min-w-0">
              <p className="eyebrow">{t.code}</p>
              <p className="mt-2 font-mono text-2xl tracking-widest">{d.code}</p>
              <p className="mt-1 text-sm text-muted">{t.friends(d.friends)}</p>
            </div>
            <Button variant="outline" className="ml-auto" onClick={copy}>
              {copied ? t.copied : t.copy}
            </Button>
          </div>
          {d.rewards.length > 0 && (
            <div className="mt-8">
              <p className="eyebrow">{t.earned}</p>
              <ul className="mt-4 divide-y divide-rule border-y border-rule">
                {d.rewards.map((c) => (
                  <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm">
                    <span className="font-mono">{c.code}</span>
                    <span>{t.reward(c)}</span>
                    <span className="text-muted">{c.used ? t.used : t.until(formatDate(c.expiresAt))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </DashSection>
  );
}
