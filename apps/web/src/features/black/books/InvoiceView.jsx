// One invoice a person made in Pirento Black, laid out to print or save as PDF: seller, client, lines with HSN/SAC,
// the tax split and the amount in words.
import {ArrowLeft, Printer} from 'lucide-react';
import {amountInWords} from '@pirento/shared';
import {blackBooks} from '../../../data/site';
import {useApi} from '../../../lib/api/useApi';
import {formatDay} from '../../../lib/format';
import {rs} from './ui';

const copy = blackBooks.invoices;

function Party({label, p}) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className="mt-2 font-medium">{p.name}</p>
      {p.address && <p className="whitespace-pre-line text-muted">{p.address}</p>}
      <p className="text-muted">
        {p.state}
        {p.gstin && ` · GSTIN ${p.gstin}`}
      </p>
    </div>
  );
}

export function InvoiceView({id, onBack}) {
  const {data: i, error} = useApi(`/black/books/invoices/${id}`);
  if (error) return <p className="text-muted">⚠ {error.message}</p>;
  if (!i) return null;
  const igst = i.totals.igst > 0;
  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
          <ArrowLeft aria-hidden className="size-4" /> {copy.back}
        </button>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full border border-rule px-5 py-2.5 text-sm hover:border-ink"
        >
          <Printer aria-hidden className="size-4" /> {copy.print}
        </button>
      </div>
      <article className="space-y-8 rounded-[22px] border border-rule bg-paper p-5 text-sm sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h2 className="text-2xl">{i.seller.gstin ? 'Tax invoice' : 'Invoice'}</h2>
          <dl className="text-right tabular-nums">
            <dt className="sr-only">Number</dt>
            <dd className="font-medium">{i.number}</dd>
            <dt className="sr-only">Date</dt>
            <dd className="text-muted">{formatDay(i.date)}</dd>
            {i.due && <dd className="text-muted">Due {formatDay(i.due)}</dd>}
            {i.status === 'cancelled' && <dd className="font-medium">{copy.cancelled}</dd>}
          </dl>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Party label="From" p={i.seller} />
          <Party label="Bill to" p={i.client} />
        </div>
        <p className="text-muted">Place of supply: {i.client.state}</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] tabular-nums">
            <thead className="border-b border-rule text-left text-muted">
              <tr>
                <th className="py-2 pr-3 font-normal">{copy.line}</th>
                <th className="py-2 pr-3 font-normal">{copy.hsn}</th>
                <th className="py-2 pr-3 text-right font-normal">{copy.qty}</th>
                <th className="py-2 pr-3 text-right font-normal">Rate</th>
                <th className="py-2 pr-3 text-right font-normal">Taxable</th>
                <th className="py-2 text-right font-normal">GST</th>
              </tr>
            </thead>
            <tbody>
              {i.lines.map((l, n) => (
                <tr key={n} className="border-b border-rule">
                  <td className="py-2 pr-3">{l.desc}</td>
                  <td className="py-2 pr-3">{l.hsn}</td>
                  <td className="py-2 pr-3 text-right">{l.qty}</td>
                  <td className="py-2 pr-3 text-right">{rs(l.rate)}</td>
                  <td className="py-2 pr-3 text-right">{rs(l.taxable)}</td>
                  <td className="py-2 text-right">
                    {l.gst}% · {rs(l.cgst + l.sgst + l.igst)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto max-w-xs space-y-1 tabular-nums">
          {[
            ['Taxable value', i.totals.taxable],
            ...(igst
              ? [['IGST', i.totals.igst]]
              : [
                  ['CGST', i.totals.cgst],
                  ['SGST', i.totals.sgst],
                ]),
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-6">
              <dt className="text-muted">{k}</dt>
              <dd>{rs(v)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-6 border-t border-rule pt-2 text-base font-medium">
            <dt>Total</dt>
            <dd>{rs(i.totals.total)}</dd>
          </div>
        </dl>
        <p>{amountInWords(i.totals.total)}</p>
        {i.notes && <p className="whitespace-pre-line text-muted">{i.notes}</p>}
        <p className="text-xs text-muted">{copy.plain}</p>
      </article>
      <p className="no-print text-sm text-muted">
        {copy.received} {rs(i.received)} · {copy.open} {rs(i.totals.total - i.received)}
      </p>
    </div>
  );
}
