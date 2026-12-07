// Services & prices: every service on sale. Finance and superadmins change a price or take a service off sale;
// superadmins add services and packages and set the questions each one asks (ServiceEditor).
import {useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {Plus} from 'lucide-react';
import {ACCESS, PRODUCTS, basePrice, servicesFor} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {api} from '../../lib/api/client';
import {useSession} from '../../lib/api/session';
import {inr} from '../../lib/format';
import {useCatalogEdits, useServicesFor} from '../../lib/prices';
import {DataTable} from './DataTable';
import {ServiceEditor} from './ServiceEditor';
import {ProductIcon} from '../../components/ui/ProductIcon';
import {chip} from '../../components/ui/chip';

const selling = PRODUCTS.filter((p) => servicesFor(p.slug).length > 0);

/** One editable price cell: type a new price, or take the service off sale. */
function PriceCell({s, onSaved}) {
  const {edits} = useCatalogEdits();
  const base = basePrice(s.slug, edits);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const save = async (body, question) => {
    if (!confirm(question)) return;
    setError('');
    try {
      await api(`/catalog/staff/prices/${s.slug}`, {method: 'PATCH', body});
      setValue('');
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({price: Number(value), offSale: false}, `Sell ${s.name} at ₹${value}? New orders pay this.`);
      }}
      className="flex flex-wrap items-center justify-end gap-2"
    >
      <span className="tabular-nums">
        {s.price == null ? (base == null ? 'On quote' : 'Off sale') : inr(s.price)}
        {s.price != null && base != null && s.price !== base && <span className="text-muted"> (was {inr(base)})</span>}
      </span>
      {base != null && (
        <>
          <label className="sr-only" htmlFor={`price-${s.slug}`}>
            New price for {s.name}
          </label>
          <input
            id={`price-${s.slug}`}
            type="number"
            min="1"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="₹"
            className="w-24 rounded-full border border-rule bg-paper px-3 py-1.5 text-sm outline-none focus:border-ink"
          />
          <button type="submit" disabled={!value} className="text-sm underline underline-offset-4 disabled:opacity-40">
            Set
          </button>
          {s.price == null ? (
            <button
              type="button"
              onClick={() => save({price: null, offSale: false}, `Put ${s.name} back on sale at ${inr(base)}?`)}
              className="text-sm underline underline-offset-4"
            >
              Back on sale
            </button>
          ) : (
            <>
              {s.price !== base && (
                <button
                  type="button"
                  onClick={() => save({price: null, offSale: false}, `Go back to ${inr(base)}?`)}
                  className="text-sm underline underline-offset-4"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => save({price: null, offSale: true}, `Take ${s.name} off sale?`)}
                className="text-sm text-muted underline underline-offset-4"
              >
                Off sale
              </button>
            </>
          )}
        </>
      )}
      {error && (
        <span role="alert" className="w-full text-right text-sm">
          ⚠ {error}
        </span>
      )}
    </form>
  );
}

export function Services({id}) {
  const [params, setParams] = useSearchParams();
  const slug = selling.some((p) => p.slug === params.get('product')) ? params.get('product') : selling[0]?.slug;
  const {user} = useSession();
  const {reload} = useCatalogEdits();
  const rows = useServicesFor(slug);
  const canEdit = ACCESS.pricing.includes(user?.role);
  const canBuild = ACCESS.catalog.includes(user?.role);
  const canPage = ACCESS.content.includes(user?.role); // content editors: a page's words and pictures only
  if (id && (canBuild || (canPage && id !== 'new'))) return <ServiceEditor slug={id} pageOnly={!canBuild} />;
  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Product" className="flex flex-wrap gap-2">
        {selling.map((p) => (
          <button
            key={p.slug}
            role="tab"
            aria-selected={slug === p.slug}
            onClick={() => setParams({product: p.slug}, {replace: true})}
            className={`inline-flex items-center gap-2 ${chip(slug === p.slug)}`}
          >
            <ProductIcon product={p} className="size-5" />
            {p.name}
          </button>
        ))}
      </div>
      {canBuild && (
        <Button to={`/admin/services/new?product=${slug}`} variant="outline" icon={Plus}>
          Add a service or package
        </Button>
      )}
      <p className="text-sm text-muted">
        {canBuild && 'Open a service to set the questions it asks before and after payment. '}
        {canPage && !canBuild && 'Open a service to change its page’s words and pictures. '}
        {canEdit
          ? 'A new price applies to new orders at once; orders already placed keep theirs.'
          : 'Finance and superadmins can change prices.'}
      </p>
      <DataTable
        rows={rows}
        rowKey={(s) => s.slug}
        columns={[
          {
            label: 'Service',
            cell: (s) =>
              canBuild || canPage ? (
                <Link to={`/admin/services/${s.slug}`} className="underline-offset-4 hover:underline">
                  {s.name}
                  {s.custom && <span className="text-muted"> · made in admin</span>}
                  {(s.questions || s.afterQuestions) && <span className="text-muted"> · own questions</span>}
                </Link>
              ) : (
                s.name
              ),
          },
          {label: 'Category', cell: (s) => s.category},
          {label: 'Delivery', cell: (s) => s.deliveryTime ?? '—'},
          {
            label: 'Price',
            right: true,
            cell: (s) => (canEdit ? <PriceCell s={s} onSaved={reload} /> : s.price == null ? 'On quote' : inr(s.price)),
          },
        ]}
      />
    </div>
  );
}
