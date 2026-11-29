// Capital → Approvals: every udhar a shop added and every P2P offer, waiting for the person's yes (Bharat ID PIN,
// or Aadhaar eSign for big P2P amounts) or no.
import {useEffect, useState} from 'react';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {BharatIdApprove, Note, StatusTag, day, money, useDigio} from './parts';

const copy = appDashboards.capital.approvals;

function Row({id, title, sub, amount, children}) {
  return (
    <li id={id} className="scroll-mt-28 space-y-4 border-b border-rule py-5 target:bg-stone">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <span className="min-w-0">
          <span className="block font-medium">{title}</span>
          <span className="text-sm text-muted">{sub}</span>
        </span>
        <span className="num text-2xl">{money(amount)}</span>
      </div>
      {children}
    </li>
  );
}

export function Approvals({d, reload}) {
  // Opened from a WhatsApp or email link to one entry: bring it into view once the list is drawn.
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({block: 'center'});
  }, []);
  const [error, setError] = useState('');
  const digio = useDigio(d.digio);
  const entries = d.entries.filter((e) => e.status === 'pending');
  const offers = d.loans.filter((l) => l.mine === 'borrowed' && l.status === 'offered');
  const decided = d.entries.filter((e) => e.status !== 'pending').slice(0, 20);

  const post = async (path, body) => {
    await api(path, {method: 'POST', body});
    reload();
  };
  const decline = (path) => async () => {
    setError('');
    try {
      await post(path, {decision: 'decline'});
    } catch (err) {
      setError(err.message);
    }
  };
  const esign = (loan) => async () => {
    setError('');
    try {
      await digio(() => api(`/capital/p2p/${loan._id}/esign`, {method: 'POST'}));
      const r = await api(`/capital/p2p/${loan._id}/esign/check`, {method: 'POST'});
      if (!r.signed) setError(copy.notSigned);
      reload();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <Note error={error} />
      <DashSection n={1} id="entries" label={copy.shops.label} title={copy.shops.title}>
        {entries.length === 0 && <p className="body text-muted">{copy.shops.empty}</p>}
        <ul className="border-t border-rule">
          {entries.map((e) => (
            <Row
              key={e._id}
              id={`entry-${e._id}`}
              title={e.shopName}
              sub={`${e.note || copy.noNote} · ${day(e.createdAt)}`}
              amount={e.amount}
            >
              <div className="flex flex-wrap items-center gap-3">
                <BharatIdApprove
                  label={copy.approve}
                  amount={e.amount}
                  d={d}
                  kind="entry"
                  id={e._id}
                  onSubmit={(proof) => post(`/capital/entries/${e._id}/decide`, {decision: 'approve', ...proof})}
                />
                <Button variant="outline" onClick={decline(`/capital/entries/${e._id}/decide`)}>
                  {copy.decline}
                </Button>
              </div>
            </Row>
          ))}
        </ul>
      </DashSection>
      <DashSection n={2} id="offers" label={copy.p2p.label} title={copy.p2p.title}>
        {offers.length === 0 && <p className="body text-muted">{copy.p2p.empty}</p>}
        <ul className="border-t border-rule">
          {offers.map((l) => (
            <Row
              key={l._id}
              id={`p2p-${l._id}`}
              title={`P2P #${l.no}`}
              sub={`${l.note || copy.noNote} · ${copy.p2p.repay(day(l.dueAt))}`}
              amount={l.amount}
            >
              <div className="flex flex-wrap items-center gap-3">
                {l.amount > d.settings.esignAbove ? (
                  <Button variant="accent" onClick={esign(l)}>
                    {copy.esign}
                  </Button>
                ) : (
                  <BharatIdApprove
                    label={copy.accept}
                    amount={l.amount}
                    d={d}
                    kind="p2p"
                    id={l._id}
                    onSubmit={(proof) => post(`/capital/p2p/${l._id}/decide`, {decision: 'accept', ...proof})}
                  />
                )}
                <Button variant="outline" onClick={decline(`/capital/p2p/${l._id}/decide`)}>
                  {copy.decline}
                </Button>
              </div>
            </Row>
          ))}
        </ul>
      </DashSection>
      {decided.length > 0 && (
        <DashSection n={3} id="decided" label={copy.done.label} title={copy.done.title}>
          <ul className="border-t border-rule">
            {decided.map((e) => (
              <li key={e._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3">
                <span>
                  {e.shopName} · <span className="text-muted">{day(e.createdAt)}</span>
                </span>
                <span className="flex items-center gap-3">
                  <StatusTag status={e.status} />
                  <span className="tabular-nums">{money(e.amount)}</span>
                </span>
              </li>
            ))}
          </ul>
        </DashSection>
      )}
    </>
  );
}
