// How you sign in to Pirento, the browsers signed in now (end one, or all at once) and the last sign-ins.
import {useState} from 'react';
import {LogOut} from 'lucide-react';
import {maskPhone} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Label} from '../../components/ui/Heading';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {DeclarationLink} from '../identity/DeclarationLink';
import {formatDate} from '../../lib/format';
import {dashboard} from '../../data/site';

const copy = dashboard;
import {useSession} from '../../lib/api/session';

export function SecurityCard({n, me}) {
  const {signOut} = useSession();
  const [error, setError] = useState('');
  const sessions = useApi('/auth/me/sessions');
  const signIns = useApi('/auth/me/sign-ins');
  const end = async (id) => {
    setError('');
    try {
      await api(`/auth/me/sessions/${id}`, {method: 'DELETE'});
      sessions.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const ways = [
    ['Email code', me.email],
    ['Mobile code', me.phone ? maskPhone(me.phone) : 'Not added'],
    ['User ID and password', me.username ? `${me.username}${me.hasPassword ? '' : ' · no password yet'}` : 'Not set'],
    ['Google', me.googleId ? 'Linked' : 'Not linked'],
  ];
  const everywhere = async () => {
    if (!confirm('Sign out of every device, this one included?')) return;
    try {
      await api('/auth/logout/everywhere', {method: 'POST'});
      signOut();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="rounded-[22px] border border-rule p-8" data-reveal>
      <Label n={n}>Security</Label>
      <dl className="mt-6 divide-y divide-rule border-y border-rule">
        {ways.map(([k, v]) => (
          <div key={k} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="break-all text-sm">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="eyebrow mt-8">{copy.security.sessions}</p>
      <ul className="mt-3 divide-y divide-rule border-y border-rule">
        {sessions.data?.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 text-sm">
            <span>
              {x.device}
              <span className="block text-xs text-muted">
                {x.current ? copy.security.thisOne : copy.security.since(formatDate(x.startedAt ?? x.lastAt))}
              </span>
            </span>
            {!x.current && (
              <button type="button" onClick={() => end(x.id)} className="underline underline-offset-4">
                {copy.security.end}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="eyebrow mt-8">{copy.security.history}</p>
      <ul className="mt-3 divide-y divide-rule border-y border-rule">
        {signIns.data?.length === 0 && <li className="py-3 text-sm text-muted">{copy.security.noHistory}</li>}
        {signIns.data?.slice(0, 8).map((x, k) => (
          <li key={k} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 text-sm">
            <span>{x.device}</span>
            <span className="text-muted">{formatDate(x.at)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">{copy.security.notYou}</p>
      <Button onClick={everywhere} variant="outline" icon={LogOut} className="mt-6">
        Sign out of every device
      </Button>
      {/* Honest about the limit: an open tab keeps its short-lived key until it runs out. */}
      <p className="mt-3 text-xs text-muted">Other devices are signed out within 15 minutes.</p>
      <div className="mt-8 border-t border-rule pt-6">
        <DeclarationLink path="/api/auth/me/export" label={copy.security.export} file="my-pirento-data.json" />
        <p className="mt-2 text-xs text-muted">{copy.security.exportNote}</p>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
