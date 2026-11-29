// A Basic Bharat ID (started at a shop, checked there with an Aadhaar OTP) becomes Full once the holder does the
// video KYC on their own phone and our team checks it. Same number; the limits that waited open then.
import {useEffect, useState} from 'react';
import {kycDone} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {loadDigio, openDigio} from './digio';

export function Upgrade({doc, onChange}) {
  const config = useApi('/identity/digio/config');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (config.data?.on) loadDigio(config.data.sdk).catch((err) => setError(err.message));
  }, [config.data]);
  const waiting = kycDone(doc);
  const start = async () => {
    setError('');
    setNote('');
    try {
      await openDigio({
        environment: config.data.environment,
        start: () => api('/identity/upgrade/kyc/start', {method: 'POST'}).then((r) => ({...r, id: r.kycId})),
      });
      const r = await api('/identity/upgrade/kyc/refresh', {method: 'POST'});
      setNote(r.waiting ? 'Done. Our team checks it and tells you.' : 'The video KYC is not finished yet.');
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="max-w-3xl space-y-4 rounded-[22px] border border-accent p-6 md:p-8" data-reveal>
      <p className="eyebrow">Basic Bharat ID</p>
      <p className="body">
        Your Bharat ID was started at a shop and checked there with an Aadhaar OTP. Do the video KYC yourself, on this
        phone, to make it Full: the same number, with every limit open.
      </p>
      {doc.upgradeReason && <p className="text-sm">⚠ Our team sent the last video KYC back: {doc.upgradeReason}</p>}
      {waiting ? (
        <p className="font-medium">Your video KYC is with our team.</p>
      ) : config.data?.on ? (
        <Button variant="accent" onClick={start}>
          Do my video KYC
        </Button>
      ) : (
        <p className="text-sm text-muted">Video KYC is not switched on yet.</p>
      )}
      {(note || error) && (
        <p role={error ? 'alert' : 'status'} className="text-sm">
          {error ? `⚠ ${error}` : note}
        </p>
      )}
    </div>
  );
}
