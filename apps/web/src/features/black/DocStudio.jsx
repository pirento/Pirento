// Black → Make a document: type what you need, pick it from the list under the box, and your documents below. A
// picked document opens in the editor (?doc=<id>).
import {useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {BLACK_DOCS, suggestDocs} from '@pirento/shared';
import {blackStudio as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate, inr} from '../../lib/format';
import {DocEditor} from './DocEditor';

export function DocStudio() {
  const [params, setParams] = useSearchParams();
  const id = params.get('doc');
  const catalogue = useApi('/black/docs/catalogue');
  const mine = useApi('/black/docs');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const open = (docId) => setParams(docId ? {doc: docId} : {});
  const start = async (template) => {
    setError('');
    try {
      open((await api('/black/docs', {method: 'POST', body: {template}}))._id);
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = async (docId) => {
    try {
      await api(`/black/docs/${docId}`, {method: 'DELETE'});
      mine.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  if (id)
    return (
      <DocEditor
        id={id}
        catalogue={catalogue.data}
        onBack={() => {
          open(null);
          mine.reload();
        }}
      />
    );

  const priceOf = (docId) => catalogue.data?.docs.find((d) => d.id === docId)?.price;
  const list = suggestDocs(q, BLACK_DOCS);
  return (
    <div className="space-y-12">
      <p className="body -mt-2">{copy.intro}</p>
      <div>
        <label htmlFor="doc-search" className="text-sm font-medium">
          {copy.search}
        </label>
        <input
          id="doc-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={copy.searchHint}
          autoComplete="off"
          className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base outline-none focus:border-ink"
        />
        {error && (
          <p role="alert" className="mt-3 text-sm">
            ⚠ {error}
          </p>
        )}
        {list.length === 0 ? (
          <p className="mt-4 text-muted">{copy.none}</p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2" aria-label="Documents">
            {list.map((d) => (
              <li key={d.id}>
                <button
                  onClick={() => start(d.id)}
                  className="flex h-full w-full items-start justify-between gap-4 rounded-[18px] border border-rule p-4 text-left transition-colors hover:border-ink"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{d.title}</span>
                    <span className="block text-sm text-muted">
                      {d.category} · {d.stamp ? copy.stamp : copy.noStamp}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm tabular-nums text-muted">
                    {priceOf(d.id) ? inr(priceOf(d.id) / 100) : copy.notOnSale}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="eyebrow">{copy.mine}</p>
        {mine.data?.length === 0 && <p className="mt-4 text-muted">{copy.empty}</p>}
        <ul className="mt-4 border-t border-rule">
          {mine.data?.map((d) => (
            <li key={d._id} id={`doc-${d._id}`} className="flex flex-wrap items-center gap-4 border-b border-rule py-4">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {d.title} · #{d.no}
                </span>
                <span className="block text-sm text-muted">
                  {copy.status[d.status]} · {formatDate(d.createdAt)}
                  {d.code && ` · ${d.code}`}
                </span>
              </span>
              <button onClick={() => open(d._id)} className="text-sm underline underline-offset-4">
                {copy.open}
              </button>
              {d.status === 'draft' && (
                <button
                  onClick={() => remove(d._id)}
                  className="text-sm text-muted underline underline-offset-4 hover:text-ink"
                >
                  {copy.delete}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
