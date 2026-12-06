// Pirento One → Sell: a link and QR for every product a member sells, and booking a service for a client, who pays
// for it from their own account. The server prices the order and checks the answers like a normal checkout.
import {useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {Check, Copy, QrCode} from 'lucide-react';
import {
  ONE_LINES,
  PRODUCTS,
  checkoutQuestions,
  oneLink,
  packageOf,
  packagesOf,
  recipientsFromCsv,
  serviceQuestions,
} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {appDashboards, giftoxCopy} from '../../data/site';
import {Question} from '../orders/Question';
import {api} from '../../lib/api/client';
import {inr} from '../../lib/format';
import {useServicesFor} from '../../lib/prices';

const copy = appDashboards.one.sell;
const field = 'mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 outline-none focus:border-ink';
// One row per product: the best rate among its lines.
const SOLD = PRODUCTS.filter((p) => p.status === 'now' && ONE_LINES.some((l) => l.product === p.slug));

function ProductLink({product, code, pct}) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState(false);
  const link = oneLink(window.location.origin, `/${product.slug}`, code);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the link is on screen to copy by hand.
    }
  };
  return (
    <li className="border-b border-rule py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="min-w-0">
          <span className="block font-medium">{product.name}</span>
          <span className="block break-all text-xs text-muted">{link}</span>
          <span className="text-xs text-muted">{copy.rate(pct)}</span>
        </span>
        <span className="flex gap-2">
          <Button variant="outline" icon={QrCode} onClick={() => setQr(!qr)} aria-expanded={qr}>
            {copy.qr}
          </Button>
          <Button variant="outline" icon={copied ? Check : Copy} onClick={copyLink}>
            {copied ? copy.copied : copy.copy}
          </Button>
        </span>
      </div>
      {qr && (
        <div className="mt-4 inline-block rounded-[14px] bg-white p-4">
          <QRCodeSVG value={link} size={160} level="M" marginSize={0} title={`QR for ${product.name}`} />
        </div>
      )}
    </li>
  );
}

function BookForClient({trained}) {
  const products = SOLD.filter((p) => trained.includes(p.slug));
  const [product, setProduct] = useState(products[0]?.slug ?? '');
  const services = useServicesFor(product).filter((s) => s.price);
  const [slug, setSlug] = useState('');
  const service = services.find((s) => s.slug === slug);
  const [packageId, setPackageId] = useState('');
  const pack = packageOf(service, packageId) ?? packageOf(service);
  const [client, setClient] = useState({name: '', email: ''});
  const [answers, setAnswers] = useState({});
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState(null);
  // Gift boxes to many people: the client's list, as on Giftox → Send to many.
  const [list, setList] = useState({text: '', rows: [], problems: []});
  const many = product === 'giftox' && list.rows.length > 0;

  if (!products.length) return <p className="body text-muted">{copy.book.untrained}</p>;
  if (booked) {
    return (
      <div role="status" className="max-w-xl">
        <p className="body">{copy.book.done(booked.orderNo, booked.email)}</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => {
            setBooked(null);
            setClient({name: '', email: ''});
            setSlug('');
            setAnswers({});
            setConsent(false);
            setList({text: '', rows: [], problems: []});
          }}
        >
          {copy.book.another}
        </Button>
      </div>
    );
  }
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const order = await api('/orders/partner/book', {
        method: 'POST',
        body: {
          ...client,
          serviceSlug: slug,
          packageId: pack?.id,
          intake: answers,
          consent,
          ...(many && {recipients: list.rows}),
        },
      });
      setBooked({...order, email: client.email});
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label={copy.book.name}
          required
          value={client.name}
          onChange={(e) => setClient({...client, name: e.target.value})}
          maxLength={80}
        />
        <Field
          label={copy.book.email}
          required
          type="email"
          value={client.email}
          onChange={(e) => setClient({...client, email: e.target.value})}
        />
        <label className="block">
          <span className="text-sm font-medium">Product</span>
          <select
            value={product}
            onChange={(e) => {
              setProduct(e.target.value);
              setSlug('');
              setAnswers({});
            }}
            className={field}
          >
            {products.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">Service</span>
          <select
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setPackageId('');
              setAnswers({});
            }}
            className={field}
          >
            <option value="">Choose one</option>
            {services.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name} · {inr(s.price)}
              </option>
            ))}
          </select>
        </label>
        {service && packagesOf(service).length > 1 && (
          <label className="block">
            <span className="text-sm font-medium">Package</span>
            <select value={pack.id} onChange={(e) => setPackageId(e.target.value)} className={field}>
              {packagesOf(service).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {inr(p.price)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {service && product === 'giftox' && (
        <div>
          <TextArea
            label={giftoxCopy.partner}
            required={false}
            rows={4}
            maxLength={200_000}
            value={list.text}
            onChange={(e) => setList({...list, text: e.target.value})}
          />
          <p className="mt-2 text-sm text-muted">{giftoxCopy.bulk.help}</p>
          <Button
            type="button"
            variant="outline"
            icon={null}
            className="mt-3"
            onClick={() => setList({text: list.text, ...recipientsFromCsv(list.text)})}
          >
            {giftoxCopy.bulk.read}
          </Button>
          {list.rows.length > 0 && <p className="mt-3 text-sm">{giftoxCopy.bulk.people(list.rows.length)}</p>}
          {list.problems.length > 0 && (
            <ul role="alert" className="mt-3 space-y-1 text-sm">
              {list.problems.slice(0, 10).map((p) => (
                <li key={`${p.line}-${p.problem}`}>
                  {giftoxCopy.bulk.line(p.line)}: {p.problem}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {service &&
        (many
          ? checkoutQuestions('giftox', service.slug, service.questions, {bulk: true})
          : serviceQuestions(service)
        ).map((q) => (
          <Question key={q.id} q={q} value={answers[q.id]} onChange={(v) => setAnswers({...answers, [q.id]: v})} />
        ))}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
        <span>{copy.book.consent}</span>
      </label>
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
      <Button type="submit" variant="accent" disabled={busy || !service || !consent}>
        {pack ? copy.book.submit(inr(pack.price * (many ? list.rows.length : 1))) : 'Book'}
      </Button>
    </form>
  );
}

export function SellSection({me}) {
  const best = (slug) => Math.max(0, ...me.rates.filter((r) => r.product === slug).map((r) => r.pct));
  return (
    <>
      <DashSection n={1} id="links" label="Links" title={copy.title}>
        <p className="body max-w-2xl">{copy.intro}</p>
        <ul className="mt-6 border-t border-rule">
          {SOLD.map((p) => (
            <ProductLink key={p.slug} product={p} code={me.code} pct={best(p.slug)} />
          ))}
        </ul>
      </DashSection>
      <DashSection n={2} id="book" label={copy.book.label} title={copy.book.title}>
        <p className="body mb-6 max-w-2xl">{copy.book.intro}</p>
        <BookForClient trained={me.trained} />
      </DashSection>
    </>
  );
}
