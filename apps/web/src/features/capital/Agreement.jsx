// Capital → Agreement: the yearly credit agreement with Pirento Capital, signed once with Aadhaar eSign on an
// e-stamp (Digio). It sets the limit udhar may reach and runs 12 months; renewal opens 30 days before the end.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {Note, StatusTag, day, money, useDigio} from './parts';

const copy = appDashboards.capital.agreement;

export function Agreement({d, reload}) {
  const words = useApi(d.canSign ? '/capital/agreement' : null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const digio = useDigio(d.digio);
  const insured = d.insurance.some((p) => p.status === 'active' && new Date(p.expiresOn) > new Date());
  const a = d.agreement;
  const sign = async () => {
    setError('');
    setNote('');
    try {
      await digio(() => api('/capital/agreement', {method: 'POST'}));
      const r = await api('/capital/agreement/check', {method: 'POST'});
      setNote(r.signed ? copy.signed : copy.notYet);
      reload();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <>
      <DashSection n={1} id="now" label={copy.now.label} title={copy.now.title}>
        {a ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-rule p-6">
            <span>
              <span className="block font-medium">
                {copy.now.no(a.no)} · {copy.now.limit(money(a.limit))}
              </span>
              <span className="text-sm text-muted">{copy.now.until(day(a.startsAt), day(a.endsAt))}</span>
            </span>
            <StatusTag status="active" />
          </div>
        ) : (
          <p className="body">⚠ {copy.now.none}</p>
        )}
      </DashSection>
      {d.canSign && (
        <DashSection n={2} id="sign" label={copy.sign.label} title={a ? copy.sign.renewTitle : copy.sign.title}>
          {!insured ? (
            <p className="body">
              {copy.sign.needInsurance}{' '}
              <Link to="/capital/dashboard/insurance" className="underline">
                {copy.sign.toInsurance}
              </Link>
            </p>
          ) : (
            <div className="space-y-6">
              {words.data && (
                <pre className="max-h-[28rem] overflow-auto rounded-[14px] bg-stone p-5 text-xs leading-relaxed whitespace-pre-wrap">
                  {words.data.lines.join('\n')}
                </pre>
              )}
              <p className="text-sm text-muted">{copy.sign.how(words.data?.fee ? money(words.data.fee) : '')}</p>
              <Button variant="accent" onClick={sign}>
                {copy.sign.button}
              </Button>
              <Note error={error} note={note} />
            </div>
          )}
        </DashSection>
      )}
      {d.agreements.length > 0 && (
        <DashSection n={d.canSign ? 3 : 2} id="past" label={copy.past.label} title={copy.past.title}>
          <ul className="border-t border-rule">
            {d.agreements.map((x) => (
              <li key={x._id} className="flex flex-wrap justify-between gap-3 border-b border-rule py-3">
                <span>
                  {copy.now.no(x.no)} · {money(x.limit)}
                </span>
                <span className="text-sm text-muted">{copy.now.until(day(x.startsAt), day(x.endsAt))}</span>
              </li>
            ))}
          </ul>
        </DashSection>
      )}
    </>
  );
}
