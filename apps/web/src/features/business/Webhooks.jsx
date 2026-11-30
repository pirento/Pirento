// Business dashboard: the webhook URL we tell about consents and checks, its signing secret, and the last
// deliveries. The URL must be https on the registered website; the secret signs each body (X-BharatID-Signature).
import {useState} from 'react';
import {Copy} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {bharatIdBusiness} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';
import {AppFrame} from '../products/AppFrame';
import {DataTable} from '../admin/DataTable';

const copy = bharatIdBusiness.webhooks;

export function Webhooks({frame}) {
  const hook = useApi('/identity/business/me/webhook');
  const [url, setUrl] = useState(null);
  const [secret, setSecret] = useState(null);
  const [error, setError] = useState('');
  const d = hook.data;
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/identity/business/me/webhook', {method: 'PUT', body: {url: url ?? d.url}});
      setUrl(null);
      hook.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const rotate = async () => {
    if (!confirm(copy.rotateConfirm)) return;
    setSecret((await api('/identity/business/me/webhook/rotate', {method: 'POST'})).secret);
  };
  return (
    <AppFrame {...frame} title={copy.title} intro={copy.intro}>
      {d && (
        <div className="max-w-3xl space-y-8">
          <form onSubmit={save} className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <Field label={copy.url} type="url" value={url ?? d.url} onChange={(e) => setUrl(e.target.value)} />
            </div>
            <Button type="submit" icon={null}>
              {copy.save}
            </Button>
          </form>
          {error && (
            <p role="alert" className="text-sm">
              ⚠ {error}
            </p>
          )}
          {(secret ?? d.secret) && (
            <div>
              <p className="text-sm font-medium">{copy.secret}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <code className="min-w-0 break-all rounded-[10px] bg-stone px-3 py-2 text-sm">
                  {secret ?? d.secret}
                </code>
                <Button
                  variant="outline"
                  icon={Copy}
                  onClick={() => navigator.clipboard?.writeText(secret ?? d.secret)}
                >
                  {copy.copy}
                </Button>
                <button type="button" onClick={rotate} className="text-sm underline underline-offset-4">
                  {copy.rotate}
                </button>
              </div>
            </div>
          )}
          <p className="text-sm text-muted">
            {copy.events}: {d.events.join(', ')}. {copy.how}
          </p>
          <DataTable
            rows={d.deliveries}
            empty={copy.empty}
            columns={[
              {label: 'Event', cell: (r) => r.event},
              {label: 'Status', cell: (r) => r.status},
              {label: 'Tries', right: true, cell: (r) => r.tries},
              {label: 'Last answer', right: true, cell: (r) => r.lastCode ?? '—'},
              {label: 'When', cell: (r) => formatDate(r.createdAt)},
            ]}
          />
        </div>
      )}
    </AppFrame>
  );
}
