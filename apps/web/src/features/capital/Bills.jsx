// Capital → Bills: each bill the person pays (sign it, see its lines, pay it now) and each they are paid (as a shop
// owner or lender). After a default, paying here lifts the Bharat ID hold.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {useSession} from '../../lib/api/session';
import {addMoney} from '../account/WalletPanel';
import {BharatIdApprove, Note, StatusTag, day, money, useDigio} from './parts';

const copy = appDashboards.capital.bills;

function BillRow({bill, d, reload}) {
  const {user} = useSession();
  const [lines, setLines] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const digio = useDigio(d.digio);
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
  const show = act(async () => setLines(lines ? null : (await api(`/capital/bills/${bill._id}`)).lines));
  const pay = act(async () => {
    const r = await api(`/capital/bills/${bill._id}/pay`, {method: 'POST'});
    setNote(r.result === 'paid' ? copy.paidNow : copy.collecting);
  });
  // By UPI: only what the wallet is short goes through Razorpay into the wallet, then the bill is paid from it.
  const payByUpi = act(async () => {
    const [w, cfg] = await Promise.all([api('/wallet'), api('/wallet/topup/config')]);
    const short = Math.ceil(Math.max(0, bill.total - w.balance) / 100);
    if (short > 0) {
      if (!cfg.razorpayKeyId && !cfg.testTopup) throw new Error(copy.noUpi);
      await addMoney(short, user, cfg);
      if ((await api('/wallet')).balance < bill.total) return setNote(copy.upiClosed);
    }
    const r = await api(`/capital/bills/${bill._id}/pay`, {method: 'POST'});
    setNote(r.result === 'paid' ? copy.paidNow : copy.collecting);
  });
  const esign = act(async () => {
    await digio(() => api(`/capital/bills/${bill._id}/esign`, {method: 'POST'}));
    const r = await api(`/capital/bills/${bill._id}/esign/check`, {method: 'POST'});
    if (!r.signed) setNote(copy.notSigned);
  });
  const owe = bill.mine;
  const open = ['open', 'signed', 'defaulted'].includes(bill.status);

  return (
    <li className="space-y-4 border-b border-rule py-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <span className="min-w-0">
          <span className="block font-medium">
            {bill.kind === 'p2p' ? 'P2P udhar' : bill.shopName || copy.shop} · #{bill.no}
          </span>
          <span className="text-sm text-muted">
            {owe ? copy.youPay : copy.youGet} · {copy.due(day(bill.dueAt))}
            {bill.month && ` · ${bill.month}`}
          </span>
        </span>
        <span className="flex items-center gap-3">
          <StatusTag status={bill.status} />
          <span className="num text-2xl">{money(bill.total)}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={show}>
          {lines ? copy.hide : copy.show}
        </Button>
        {owe &&
          bill.status === 'open' &&
          (bill.total > d.settings.esignAbove ? (
            <Button variant="accent" onClick={esign}>
              {copy.esign}
            </Button>
          ) : (
            <BharatIdApprove
              label={copy.sign}
              amount={bill.total}
              d={d}
              kind="bill"
              id={bill._id}
              onSubmit={(proof) => api(`/capital/bills/${bill._id}/sign`, {method: 'POST', body: proof}).then(reload)}
            />
          ))}
        {owe && open && (
          <>
            <Button variant={bill.status === 'defaulted' ? 'accent' : 'outline'} onClick={payByUpi}>
              {copy.payUpi}
            </Button>
            <Button variant="outline" onClick={pay}>
              {copy.pay}
            </Button>
          </>
        )}
      </div>
      {/balance/i.test(error) && (
        <Link to="/capital/dashboard/wallet" className="text-sm underline">
          {copy.topUp}
        </Link>
      )}
      <Note error={error} note={note} />
      {lines && (
        <pre className="overflow-x-auto rounded-[14px] bg-stone p-4 text-xs leading-relaxed whitespace-pre-wrap">
          {lines.join('\n')}
        </pre>
      )}
    </li>
  );
}

export function Bills({d, reload}) {
  const mine = d.bills.filter((b) => b.mine);
  const theirs = d.bills.filter((b) => !b.mine);
  return (
    <>
      <DashSection n={1} id="pay" label={copy.pay_.label} title={copy.pay_.title}>
        <p className="body mb-6 max-w-2xl">{copy.how(d.settings.graceDays, money(d.settings.esignAbove))}</p>
        {mine.length === 0 && <p className="body text-muted">{copy.empty}</p>}
        <ul className="border-t border-rule">
          {mine.map((b) => (
            <BillRow key={b._id} bill={b} d={d} reload={reload} />
          ))}
        </ul>
      </DashSection>
      {theirs.length > 0 && (
        <DashSection n={2} id="get" label={copy.get.label} title={copy.get.title}>
          <ul className="border-t border-rule">
            {theirs.map((b) => (
              <BillRow key={b._id} bill={b} d={d} reload={reload} />
            ))}
          </ul>
        </DashSection>
      )}
    </>
  );
}
