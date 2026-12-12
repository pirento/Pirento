// Admin → System → Webhooks (superadmins): the last 14 days of provider webhooks every service answered (kept by
// auth), filtered by service or failures, each one opened to read its body and sent again through the gateway.
import {useState} from 'react';
import {Label} from '../../components/ui/Heading';
import {Tag} from '../../components/ui/Tag';
import {chip} from '../../components/ui/chip';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';
import {DataTable} from './DataTable';

const SERVICES = ['', 'orders', 'wallet', 'identity', 'vault', 'support'];

export function WebhookInbox({n}) {
  const [service, setService] = useState('');
  const [failed, setFailed] = useState(false);
  const list = useApi(`/auth/admin/webhooks?service=${service}&failed=${failed ? 1 : ''}`);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const replay = async (row) => {
    setNote('');
    try {
      const data = await api(`/system/webhooks/${row._id}/replay`, {method: 'POST'});
      setNote(`Sent again: ${row.service}${row.path} answered ${data.status ?? 'nothing'}.`);
      list.reload();
    } catch (err) {
      setNote(err.message);
    }
  };
  return (
    <section className="space-y-4">
      <Label n={n}>Webhooks</Label>
      <p className="text-sm text-muted">
        What Razorpay, Digio and WhatsApp sent in the last 14 days and what each service answered. Sending one again
        goes through the same signature check, and money moves only once by its reference.
      </p>
      <div className="flex flex-wrap gap-2">
        {SERVICES.map((s) => (
          <button key={s || 'all'} type="button" className={chip(service === s)} onClick={() => setService(s)}>
            {s || 'All'}
          </button>
        ))}
        <button type="button" className={chip(failed)} onClick={() => setFailed(!failed)}>
          Failed only
        </button>
      </div>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
      <DataTable
        error={list.error}
        rows={list.data}
        empty="No webhooks in these 14 days."
        columns={[
          {label: 'When', cell: (w) => formatDate(w.createdAt)},
          {label: 'Service', cell: (w) => `${w.service}${w.path}`},
          {label: 'Event', cell: (w) => (w.event || '—') + (w.replay ? ' (sent again)' : '')},
          {
            label: 'Answer',
            cell: (w) => (w.status >= 200 && w.status < 300 ? w.status : <Tag tone="accent">{w.status}</Tag>),
          },
          {
            label: '',
            cell: (w) => (
              <span className="flex gap-3">
                <button
                  type="button"
                  className="underline underline-offset-4"
                  onClick={() => setOpen(open === w._id ? null : w._id)}
                >
                  {open === w._id ? 'Hide' : 'Body'}
                </button>
                {!w.cut && (
                  <button type="button" className="underline underline-offset-4" onClick={() => replay(w)}>
                    Send again
                  </button>
                )}
              </span>
            ),
          },
        ]}
      />
      {open && (
        <pre className="max-h-80 overflow-auto rounded-[18px] border border-rule p-4 text-xs break-all whitespace-pre-wrap">
          {list.data?.find((w) => w._id === open)?.body}
        </pre>
      )}
    </section>
  );
}
