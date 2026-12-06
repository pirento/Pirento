// Generic staff queue: status filter pills over a list, optionally a product picker, kept live; with `assign`,
// superadmins and team leads tick rows and hand them to one person at once.
import {useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {ACCESS, HANDS_OUT_WORK, PRODUCTS} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {useSession} from '../../lib/api/session';
import {chip} from '../../components/ui/chip';

// Queues refresh themselves this often while the tab is in view.
export const LIVE_MS = 30_000;

// `byProduct` turns on the product picker; its `none` label, if given, adds requests tied to no product.
// `search` is the search box's placeholder; a search looks across every status, so the pills step aside.
// `assign`: {path: (id) => the item's assign route, area: the ACCESS area whose people may take it}.
export function StaffQueue({path, filters, render, byProduct, search, assign}) {
  const {user} = useSession();
  const [filter, setFilter] = useState(filters[0].value);
  // A link such as /admin/orders?product=legal opens on that product.
  const [params] = useSearchParams();
  const [product, setProduct] = useState(params.get('product') ?? '');
  const [q, setQ] = useState('');
  const term = q.trim();
  // A filter is a status, or a ready query such as "mine=1".
  const query = [
    term ? `q=${encodeURIComponent(term)}` : filter && (filter.includes('=') ? filter : `status=${filter}`),
    product && `product=${product}`,
  ]
    .filter(Boolean)
    .join('&');
  const queue = useApi(`${path}${query ? `?${query}` : ''}`, {every: LIVE_MS});
  // Staff limited to some products only get those to pick from; the server enforces the same scope.
  const scoped = user?.role === 'staff' && user.products?.length > 0;
  const choices = scoped ? PRODUCTS.filter((p) => user.products.includes(p.slug)) : PRODUCTS;
  const bulk = assign && HANDS_OUT_WORK.includes(user?.role) && queue.data?.length > 0;
  return (
    <>
      {search && (
        <label className="mt-8 block max-w-md">
          <span className="sr-only">Search</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={search}
            className="block w-full rounded-full border border-rule bg-paper px-5 py-2.5 text-sm outline-none focus:border-ink"
          />
        </label>
      )}
      {byProduct && choices.length > 1 && (
        <label className="mt-8 flex max-w-xs items-center gap-3 text-sm">
          <span className="shrink-0 text-muted">Product</span>
          <select
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            className="block w-full rounded-full border border-rule bg-paper px-4 py-2 outline-none focus:border-ink"
          >
            <option value="">All products</option>
            {choices.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
            {byProduct.none && !scoped && <option value="none">{byProduct.none}</option>}
          </select>
        </label>
      )}
      <div role="tablist" aria-label="Filter" className="no-scrollbar mt-8 flex gap-2 overflow-x-auto">
        {filters.map((f) => (
          <button
            key={f.label}
            role="tab"
            aria-selected={!term && filter === f.value}
            onClick={() => {
              setFilter(f.value);
              setQ('');
            }}
            className={`shrink-0 ${chip(!term && filter === f.value)}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="mt-8 border-t border-rule">
        {queue.error && <p className="body py-6">⚠ {queue.error.message}</p>}
        {queue.data?.length === 0 && <p className="body py-6">Nothing here. All caught up.</p>}
        {bulk ? (
          <BulkAssign items={queue.data} assign={assign} render={render} reload={queue.reload} />
        ) : (
          queue.data?.map((item) => render(item, queue.reload))
        )}
      </div>
    </>
  );
}

// The work queues, shown as sections of the admin dashboard.

/** Rows with a tick each, and one bar to hand every ticked one to a person who works that area. */
function BulkAssign({items, assign, render, reload}) {
  const team = useApi('/auth/admin/team');
  const [picked, setPicked] = useState([]);
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const people = team.data?.filter((m) => ACCESS[assign.area].includes(m.role) && !m.suspended) ?? [];
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const send = async () => {
    const m = people.find((p) => p._id === to);
    setBusy(true);
    // One call per item through the usual route, so each is checked, audited and notified as a single assign is.
    const results = await Promise.allSettled(
      picked.map((id) =>
        api(assign.path(id), {method: 'PATCH', body: {assignee: m ? {id: m._id, email: m.email} : null}}),
      ),
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    setNote(failed ? `${picked.length - failed} handed over, ${failed} refused.` : `${picked.length} handed over.`);
    setPicked([]);
    setBusy(false);
    reload();
  };
  return (
    <>
      {picked.length > 0 && (
        <div className="sticky top-2 z-10 my-4 flex flex-wrap items-center gap-3 rounded-[18px] border border-rule bg-paper p-3 text-sm">
          <span>{picked.length} ticked</span>
          <label className="sr-only" htmlFor="bulk-to">
            Hand them to
          </label>
          <select
            id="bulk-to"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-full border border-rule bg-paper px-3 py-1.5"
          >
            <option value="">Nobody (hand back)</option>
            {people.map((p) => (
              <option key={p._id} value={p._id}>
                {p.email}
              </option>
            ))}
          </select>
          <Button icon={null} disabled={busy} onClick={send}>
            Hand over
          </Button>
          <button type="button" className="underline underline-offset-4" onClick={() => setPicked([])}>
            Untick all
          </button>
        </div>
      )}
      {note && (
        <p role="status" className="py-3 text-sm">
          {note}
        </p>
      )}
      {items.map((item) => (
        <div key={item._id} className="flex items-start gap-3">
          <input
            type="checkbox"
            aria-label="Tick for handing over"
            className="mt-6 size-4 shrink-0"
            checked={picked.includes(item._id)}
            onChange={() => toggle(item._id)}
          />
          <div className="min-w-0 flex-1">{render(item, reload)}</div>
        </div>
      ))}
    </>
  );
}
