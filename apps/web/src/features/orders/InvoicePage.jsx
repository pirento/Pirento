// /invoices/:id: one invoice for a plan, a place, carbon credits or a month of API calls paid from the wallet, to
// print or save as PDF. Order invoices open on their receipt page under their product instead.
import {Link, useParams} from 'react-router-dom';
import {ArrowLeft, Printer} from 'lucide-react';
import {hub} from '../../data/site';
import {useSignedIn} from '../auth/useSignedIn';
import {NotFound} from '../ecosystem/NotFoundPage';
import {useApi} from '../../lib/api/useApi';
import {usePageMeta} from '../../lib/page';
import {InvoiceDoc} from './InvoiceDoc';

export function InvoicePage() {
  const {id} = useParams();
  const {redirect, user} = useSignedIn({area: 'any'});
  const {data: invoice, error} = useApi(user ? `/orders/invoices/${id}` : null);
  usePageMeta({title: invoice ? `Invoice ${invoice.invoiceNo} — Pirento` : 'Invoice — Pirento'});
  if (redirect) return redirect;
  if (error) return <NotFound />;
  if (!invoice) return <div className="min-h-dvh" />;
  return (
    <div>
      <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-4">
        <Link to="/receipts" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
          <ArrowLeft aria-hidden className="size-4" /> {hub.invoices.back}
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full border border-rule px-5 py-2.5 text-sm hover:border-ink"
        >
          <Printer aria-hidden className="size-4" /> Print or save as PDF
        </button>
      </div>
      <article className="print-mono mx-auto max-w-3xl overflow-hidden rounded-[22px] border border-rule print:rounded-none print:border-0">
        <InvoiceDoc invoice={invoice} size="a4" />
      </article>
    </div>
  );
}
