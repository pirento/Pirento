// Admin → Giftox: stock on the shelf (sold-out and the warning level), the items for a box of your own, vendors,
// the work waiting (reorders, branded boxes, people without an address, ratings) and, for finance and superadmins,
// bulk discounts and the packing fee.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {chip} from '../../components/ui/chip';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {inr} from '../../lib/format';

const copy = giftoxCopy.admin;
const MONEY = ['finance', 'superadmin']; // ACCESS.pricing
const row = 'flex flex-wrap items-end gap-3 border-b border-rule py-4';
const select = 'mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base focus:border-ink';

/** Saves with a call and reloads; the line under it says how it went. */
function useSave(onSaved) {
  const [note, setNote] = useState('');
  const save = async (path, method, body) => {
    setNote('');
    try {
      await api(path, {method, body});
      setNote('Saved.');
      onSaved();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return {save, note};
}

function StockRow({r, vendors, onSaved}) {
  const [counted, setCounted] = useState(r.stock !== null);
  const [stock, setStock] = useState(String(r.stock ?? 0));
  const [lowAt, setLowAt] = useState(String(r.lowAt));
  const [vendorId, setVendorId] = useState(r.vendorId ?? '');
  const {save, note} = useSave(onSaved);
  return (
    <li className={row}>
      <span className="min-w-0 basis-full sm:basis-56">
        <span className="block font-medium">{r.name}</span>
        <span className="block text-sm text-muted">
          {copy.sold30}: {r.sold30}
          {r.stock !== null && r.stock <= r.lowAt && ` · ${r.stock === 0 ? giftoxCopy.soldOut : copy.reorder}`}
        </span>
      </span>
      <label className="flex items-center gap-2 pb-3 text-sm">
        <input type="checkbox" className="size-4" checked={!counted} onChange={(e) => setCounted(!e.target.checked)} />
        {copy.notCounted}
      </label>
      <div className="w-28">
        <Field
          label={copy.stock}
          type="number"
          min={0}
          disabled={!counted}
          value={stock}
          onChange={(e) => setStock(e.target.value)}
        />
      </div>
      <div className="w-24">
        <Field label={copy.lowAt} type="number" min={0} value={lowAt} onChange={(e) => setLowAt(e.target.value)} />
      </div>
      <label className="block w-48">
        <span className="text-sm font-medium">{copy.vendor}</span>
        <select value={vendorId} onChange={(e) => setVendorId(e.target.value)} className={select}>
          <option value="">—</option>
          {vendors.map((v) => (
            <option key={v._id} value={v._id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      <Button
        type="button"
        variant="outline"
        icon={null}
        onClick={() =>
          save(`/orders/staff/giftox/stock/${encodeURIComponent(r.key)}`, 'PUT', {
            stock: counted ? Number(stock) || 0 : null,
            lowAt: Number(lowAt) || 0,
            vendorId: vendorId || null,
          })
        }
      >
        {copy.save}
      </Button>
      {note && <p className="basis-full text-sm">{note}</p>}
    </li>
  );
}

function ItemForm({item, onSaved}) {
  const [f, setF] = useState({
    name: item?.name ?? '',
    about: item?.about ?? '',
    price: item ? String(item.price / 100) : '',
    active: item?.active ?? true,
  });
  const {save, note} = useSave(onSaved);
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  return (
    <form
      className={row}
      onSubmit={(e) => {
        e.preventDefault();
        const body = {...f, price: Math.round(Number(f.price) * 100)};
        save(
          item ? `/orders/staff/giftox/items/${item.id}` : '/orders/staff/giftox/items',
          item ? 'PUT' : 'POST',
          body,
        );
        if (!item) setF({name: '', about: '', price: '', active: true});
      }}
    >
      <div className="w-full sm:w-56">
        <Field label={copy.name} required maxLength={80} value={f.name} onChange={set('name')} />
      </div>
      <div className="w-full sm:w-64">
        <Field label={copy.about} maxLength={200} value={f.about} onChange={set('about')} />
      </div>
      <div className="w-28">
        <Field label={copy.price} type="number" min={1} step="0.01" required value={f.price} onChange={set('price')} />
      </div>
      <label className="flex items-center gap-2 pb-3 text-sm">
        <input
          type="checkbox"
          className="size-4"
          checked={f.active}
          onChange={(e) => setF({...f, active: e.target.checked})}
        />
        {copy.active}
      </label>
      <Button type="submit" variant="outline" icon={null}>
        {item ? copy.save : copy.addItem}
      </Button>
      {note && <p className="basis-full text-sm">{note}</p>}
    </form>
  );
}

function VendorForm({vendor, onSaved}) {
  const [f, setF] = useState({
    name: vendor?.name ?? '',
    contact: vendor?.contact ?? '',
    phone: vendor?.phone ?? '',
    email: vendor?.email ?? '',
    leadDays: vendor?.leadDays ?? '',
    notes: vendor?.notes ?? '',
  });
  const {save, note} = useSave(onSaved);
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  return (
    <form
      className={row}
      onSubmit={(e) => {
        e.preventDefault();
        const body = {...f, leadDays: f.leadDays === '' ? null : Number(f.leadDays)};
        save(
          vendor ? `/orders/staff/giftox/vendors/${vendor._id}` : '/orders/staff/giftox/vendors',
          vendor ? 'PUT' : 'POST',
          body,
        );
        if (!vendor) setF({name: '', contact: '', phone: '', email: '', leadDays: '', notes: ''});
      }}
    >
      <div className="w-full sm:w-56">
        <Field label={copy.name} required maxLength={120} value={f.name} onChange={set('name')} />
      </div>
      <div className="w-full sm:w-44">
        <Field label={copy.contact} maxLength={80} value={f.contact} onChange={set('contact')} />
      </div>
      <div className="w-40">
        <Field label={copy.phone} maxLength={20} value={f.phone} onChange={set('phone')} />
      </div>
      <div className="w-full sm:w-56">
        <Field label={copy.email} type="email" value={f.email} onChange={set('email')} />
      </div>
      <div className="w-32">
        <Field label={copy.leadDays} type="number" min={0} max={90} value={f.leadDays} onChange={set('leadDays')} />
      </div>
      <div className="w-full">
        <Field label={copy.notes} maxLength={500} value={f.notes} onChange={set('notes')} />
      </div>
      <Button type="submit" variant="outline" icon={null}>
        {vendor ? copy.save : copy.addVendor}
      </Button>
      {note && <p className="basis-full text-sm">{note}</p>}
    </form>
  );
}

function Settings({settings, onSaved}) {
  const [tiers, setTiers] = useState(settings.bulkTiers.map((t) => ({min: String(t.min), pct: String(t.pct)})));
  const [fee, setFee] = useState(String(settings.customFee / 100));
  const {save, note} = useSave(onSaved);
  const setTier = (i, k) => (e) => setTiers(tiers.map((t, j) => (j === i ? {...t, [k]: e.target.value} : t)));
  return (
    <form
      className="max-w-xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save('/orders/staff/giftox/settings', 'PUT', {
          bulkTiers: tiers.map((t) => ({min: Number(t.min), pct: Number(t.pct)})),
          customFee: Math.round(Number(fee) * 100) || 0,
        });
      }}
    >
      <div>
        <p className="font-medium">{copy.tiers}</p>
        <p className="mt-1 text-sm text-muted">{copy.tiersIntro}</p>
        <ul className="mt-4 space-y-3">
          {tiers.map((t, i) => (
            <li key={i} className="flex items-end gap-3">
              <div className="w-32">
                <Field label={copy.from} type="number" min={2} value={t.min} onChange={setTier(i, 'min')} />
              </div>
              <div className="w-28">
                <Field
                  label={copy.pct}
                  type="number"
                  min={0.5}
                  max={50}
                  step="0.5"
                  value={t.pct}
                  onChange={setTier(i, 'pct')}
                />
              </div>
              <button
                type="button"
                onClick={() => setTiers(tiers.filter((_, j) => j !== i))}
                className="pb-3 text-sm text-muted underline underline-offset-4 hover:text-ink"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        {tiers.length < 5 && (
          <button
            type="button"
            onClick={() => setTiers([...tiers, {min: '', pct: ''}])}
            className="mt-3 text-sm underline underline-offset-4"
          >
            {copy.addTier}
          </button>
        )}
      </div>
      <Field label={copy.fee} type="number" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />
      <Button type="submit" variant="accent" icon={null}>
        {copy.saveSettings}
      </Button>
      {note && <p className="text-sm">{note}</p>}
    </form>
  );
}

function Work({data}) {
  const list = (title, rows, empty, render) => (
    <section>
      <h2 className="text-2xl">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-4 border-t border-rule">{rows.map(render)}</ul>
      )}
    </section>
  );
  const li = 'flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3.5 text-sm';
  return (
    <div className="space-y-12">
      {list(copy.reorder, data.reorder, copy.reorderEmpty, (r) => (
        <li key={r.key} className={li}>
          <span className="font-medium">{r.name}</span>
          <span className="text-muted tabular-nums">
            {r.stock} left · {copy.sold30}: {r.sold30}
            {r.vendorId && ` · ${data.vendors.find((v) => v._id === r.vendorId)?.name ?? ''}`}
          </span>
        </li>
      ))}
      {list(copy.branding, data.branding, copy.brandingEmpty, (o) => (
        <li key={o._id} className={li}>
          <Link to={`/orders/${o._id}`} className="font-medium underline-offset-4 hover:underline">
            #{o.orderNo} · {o.serviceName}
            {o.quantity > 1 && ` × ${o.quantity}`}
          </Link>
          <span className="text-muted">{giftoxCopy.order.brandingSteps[o.branding.step]?.split('.')[0]}</span>
        </li>
      ))}
      {list(copy.waiting, data.waiting, copy.waitingEmpty, (o) => (
        <li key={o._id} className={li}>
          <Link to={`/orders/${o._id}`} className="font-medium underline-offset-4 hover:underline">
            #{o.orderNo} · {o.serviceName}
          </Link>
          <span className="text-muted tabular-nums">
            {o.waiting} of {o.people} waiting
          </span>
        </li>
      ))}
      {list(copy.ratings, data.ratings, '—', (r) => (
        <li key={r.orderNo} className={li}>
          <span>
            #{r.orderNo} · {r.serviceName}
          </span>
          <span className="max-w-full text-muted sm:max-w-md">
            {'★'.repeat(r.stars)}
            {r.comment && ` · ${r.comment}`}
          </span>
        </li>
      ))}
    </div>
  );
}

export function GiftoxAdmin({me}) {
  const {data, error, reload} = useApi('/orders/staff/giftox');
  const money = MONEY.includes(me?.role);
  const tabs = Object.entries(copy.tabs).filter(([id]) => id !== 'settings' || money);
  const [tab, setTab] = useState('stock');
  if (error) return <p className="text-muted">⚠ {error.message}</p>;
  if (!data) return <p className="text-muted">Loading…</p>;
  return (
    <div className="space-y-10">
      <div role="tablist" aria-label="Giftox" className="flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={chip(tab === id)}
          >
            {label}
            {id === 'work' && data.reorder.length + data.branding.length > 0 && (
              <span className="ml-1.5 tabular-nums opacity-70">{data.reorder.length + data.branding.length}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <div>
          <p className="max-w-2xl text-sm text-muted">{copy.stockIntro}</p>
          <ul className="mt-6 border-t border-rule">
            {[...data.boxes, ...data.items].map((r) => (
              <StockRow key={r.key} r={r} vendors={data.vendors} onSaved={reload} />
            ))}
          </ul>
        </div>
      )}

      {tab === 'items' && (
        <div>
          <p className="max-w-2xl text-sm text-muted">{copy.itemsIntro}</p>
          <div className="mt-6 border-t border-rule">
            {money ? (
              <>
                {data.items.map((i) => (
                  <ItemForm key={i.id} item={i} onSaved={reload} />
                ))}
                <ItemForm onSaved={reload} />
              </>
            ) : (
              <ul>
                {data.items.map((i) => (
                  <li key={i.id} className={`${row} justify-between text-sm`}>
                    <span className="font-medium">{i.name}</span>
                    <span className="text-muted">
                      {inr(i.price / 100)}
                      {!i.active && ' · off'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'vendors' && (
        <div>
          <p className="max-w-2xl text-sm text-muted">{copy.vendorsIntro}</p>
          <div className="mt-6 border-t border-rule">
            {data.vendors.map((v) => (
              <VendorForm key={v._id} vendor={v} onSaved={reload} />
            ))}
            <VendorForm onSaved={reload} />
          </div>
        </div>
      )}

      {tab === 'work' && <Work data={data} />}
      {tab === 'settings' && money && <Settings settings={data.settings} onSaved={reload} />}
    </div>
  );
}
