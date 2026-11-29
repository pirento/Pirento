// Capital → Bank auto-pay: the eNACH mandate on Digio that takes a due bill from the bank when the wallet is short.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {Tag} from '../../components/ui/Tag';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {Note, StatusTag, money, useDigio} from './parts';

const copy = appDashboards.capital.autopay;

export function AutoPay({d, reload}) {
  const [max, setMax] = useState('50000');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const digio = useDigio(d.digio);
  const m = d.mandate;
  const act = (fn) => async () => {
    setError('');
    setNote('');
    try {
      await fn();
      reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const start = act(async () => {
    await digio(() => api('/capital/mandate', {method: 'POST', body: {maxRupees: Number(max)}}));
    const r = await api('/capital/mandate/check', {method: 'POST'});
    setNote(copy.state[r.status] ?? r.status);
  });
  const check = act(async () => {
    const r = await api('/capital/mandate/check', {method: 'POST'});
    setNote(copy.state[r.status] ?? r.status);
  });
  return (
    <>
      <DashSection n={1} id="how" label={copy.how.label} title={copy.how.title}>
        <p className="body max-w-2xl">{copy.how.body}</p>
        <p className="mt-4 text-sm">
          <Link to="/capital/dashboard/wallet" className="underline">
            {copy.how.wallet}
          </Link>
        </p>
      </DashSection>
      <DashSection n={2} id="mandate" label={copy.mandate.label} title={copy.mandate.title}>
        {!d.mandateOn ? (
          <p className="flex flex-wrap items-center gap-3 body text-muted">
            {copy.mandate.off} <Tag>Expected</Tag>
          </p>
        ) : m?.status === 'active' ? (
          <p className="flex flex-wrap items-center gap-3 body">
            <StatusTag status="active" /> {copy.mandate.active(money(m.maxAmount))}
          </p>
        ) : (
          <div className="max-w-md space-y-4">
            {m?.status === 'requested' && (
              <p className="flex flex-wrap items-center gap-3">
                <StatusTag status="requested" />
                <Button variant="outline" onClick={check}>
                  {copy.mandate.check}
                </Button>
              </p>
            )}
            <Field
              label={copy.mandate.max}
              type="number"
              min="1000"
              max="1000000"
              value={max}
              onChange={(e) => setMax(e.target.value)}
            />
            <Button variant="accent" onClick={start}>
              {copy.mandate.start}
            </Button>
          </div>
        )}
        <div className="mt-4">
          <Note error={error} note={note} />
        </div>
      </DashSection>
    </>
  );
}
