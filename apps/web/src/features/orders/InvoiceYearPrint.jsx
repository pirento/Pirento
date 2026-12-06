// /invoices/print?fy=25-26: a person's own invoices for one financial year, printed together (Receipts → Spending).
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeft, Printer} from 'lucide-react';
import {hub, shippingCopy as copy} from '../../data/site';
import {useSignedIn} from '../auth/useSignedIn';
import {useApi} from '../../lib/api/useApi';
import {usePageMeta} from '../../lib/page';
import {InvoiceDoc} from './InvoiceDoc';
import {FormatPicker, PrintArea, Sheet, useFormat, usePrintPaper} from './print';

export function InvoiceYearPrint() {
  const [params] = useSearchParams();
  const fy = params.get('fy') ?? '';
  const {redirect, user} = useSignedIn({area: 'any'});
  const {data: items, error} = useApi(user ? `/orders/invoices/mine/year?fy=${encodeURIComponent(fy)}` : null);
  const [format, setFormat] = useFormat();
  usePageMeta({title: `Invoices ${fy} — Pirento`});
  usePrintPaper(format);

  if (redirect) return redirect;
  if (error) return <p className="text-sm">⚠ {error.message}</p>;
  if (!items) return <div className="min-h-dvh" />;
  return (
    <div>
      <div className="no-print mb-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/receipts" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
            <ArrowLeft aria-hidden className="size-4" /> {hub.invoices.back}
          </Link>
          {items.length > 0 && (
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm text-paper"
            >
              <Printer aria-hidden className="size-4" /> {copy.printPages(items.length)}
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="text-muted">{hub.spending.none}</p>
        ) : (
          <>
            <FormatPicker format={format} onChange={setFormat} />
            <p className="text-xs text-muted">{format === 'thermal' ? copy.thermalTip : copy.a4Tip}</p>
          </>
        )}
      </div>
      <PrintArea>
        {items.map((i) => (
          <Sheet key={i._id} format={format}>
            <InvoiceDoc invoice={i} size={format} />
          </Sheet>
        ))}
      </PrintArea>
    </div>
  );
}
