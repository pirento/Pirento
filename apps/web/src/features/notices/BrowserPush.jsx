// Notifications → Channels: install Pirento as an app, and browser push for bell notices on this device.
import {useEffect, useState} from 'react';
import {Download} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {Label} from '../../components/ui/Heading';
import {noticesCopy} from '../../data/site';
import {pushOff, pushOn, pushState, useInstall} from '../../lib/pwa';

const copy = noticesCopy.browser;

export function BrowserPush() {
  const {canInstall, install} = useInstall();
  const [state, setState] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    pushState().then(setState, () => setState('unsupported'));
  }, []);
  const toggle = async (on) => {
    setMsg('');
    try {
      await (on ? pushOn() : pushOff());
      setState(await pushState());
    } catch (err) {
      setMsg(Notification.permission === 'denied' ? copy.denied : `⚠ ${err.message}`);
      setState(await pushState().catch(() => 'unsupported'));
    }
  };
  if (!state) return null;
  return (
    <div className="mt-6 rounded-[22px] border border-rule p-6 md:p-8" data-reveal>
      <Label n={2}>{copy.label}</Label>
      <div className="mt-6 flex items-start justify-between gap-4 border-y border-rule py-4">
        <span className="min-w-0">
          <span className="block font-medium">{copy.push}</span>
          <span className="block text-sm text-muted">{copy.states[state]}</span>
        </span>
        {(state === 'on' || state === 'available') && (
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0"
            aria-label={copy.push}
            checked={state === 'on'}
            onChange={(e) => toggle(e.target.checked)}
          />
        )}
      </div>
      {msg && (
        <p role="status" className="mt-3 text-sm">
          {msg}
        </p>
      )}
      {canInstall && (
        <Button onClick={install} variant="outline" icon={Download} className="mt-6">
          {copy.install}
        </Button>
      )}
      <p className="mt-3 text-xs text-muted">{copy.note}</p>
    </div>
  );
}
