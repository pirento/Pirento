// Capital → Insurance: the credit cover every borrower needs, bought through Pirento Capital from its insurer. A
// quote for the cover, the premium from the wallet with the PIN, the policy issued by the insurer.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {Tag} from '../../components/ui/Tag';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {BharatIdApprove, Note, day, money} from './parts';

const copy = appDashboards.capital.insurance;

export function Insurance({d, reload}) {
  const [cover, setCover] = useState(String(Math.max(10000, Math.ceil(d.profile.limit / 100 / 1000) * 1000)));
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const ask = async (e) => {
    e.preventDefault();
    setError('');
    setNote('');
    try {
      setQuote(await api(`/capital/insurance/quote?coverRupees=${Number(cover)}`));
    } catch (err) {
      setError(err.message);
    }
  };
  const buy = async (proof) => {
    const p = await api('/capital/insurance', {method: 'POST', body: {quoteId: quote.quoteId, ...proof}});
    setNote(p.status === 'active' ? copy.bought : copy.pending);
    setQuote(null);
    reload();
  };
  const active = d.insurance.filter((p) => p.status === 'active' && new Date(p.expiresOn) > new Date());
  return (
    <>
      <DashSection n={1} id="why" label={copy.why.label} title={copy.why.title}>
        <p className="body max-w-2xl">{copy.why.body}</p>
        {active.length === 0 && <p className="mt-4 font-medium">⚠ {copy.why.none}</p>}
      </DashSection>
      <DashSection n={2} id="buy" label={copy.buy.label} title={copy.buy.title}>
        {!d.insurerOn ? (
          <p className="body flex flex-wrap items-center gap-3 text-muted">
            {copy.buy.off} <Tag>Expected</Tag>
          </p>
        ) : quote ? (
          <div className="max-w-xl space-y-5 rounded-[22px] border border-rule p-6 md:p-8">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="eyebrow">{copy.buy.cover}</dt>
                <dd className="num mt-2 text-2xl">{money(quote.cover)}</dd>
              </div>
              <div>
                <dt className="eyebrow">{copy.buy.premium}</dt>
                <dd className="num mt-2 text-2xl">{money(quote.premium)}</dd>
              </div>
            </dl>
            <p className="text-sm text-muted">{copy.buy.terms}</p>
            <BharatIdApprove label={copy.buy.pay} amount={0} d={d} kind="insurance" id="buy" onSubmit={buy} />
            <Button variant="outline" onClick={() => setQuote(null)}>
              {copy.buy.other}
            </Button>
          </div>
        ) : (
          <form onSubmit={ask} className="max-w-md space-y-4">
            <Field
              label={copy.buy.howMuch}
              type="number"
              min="1000"
              step="1000"
              required
              value={cover}
              onChange={(e) => setCover(e.target.value)}
            />
            <Button type="submit" variant="accent">
              {copy.buy.quote}
            </Button>
          </form>
        )}
        <div className="mt-4 space-y-2">
          <Note error={error} note={note} />
          {/balance/i.test(error) && (
            <Link to="/capital/dashboard/wallet" className="text-sm underline">
              {copy.topUp}
            </Link>
          )}
        </div>
      </DashSection>
      <DashSection n={3} id="mine" label={copy.mine.label} title={copy.mine.title}>
        {d.insurance.length === 0 && <p className="body text-muted">{copy.mine.empty}</p>}
        <ul className="border-t border-rule">
          {d.insurance.map((p) => (
            <li key={p._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4">
              <span>
                <span className="block font-medium">
                  {p.insurer}
                  {p.policyNo && ` · ${p.policyNo}`}
                </span>
                <span className="text-sm text-muted">
                  {p.expiresOn ? copy.mine.cover(money(p.cover), day(p.expiresOn)) : money(p.cover)} ·{' '}
                  {copy.mine.premium(money(p.premium))}
                  {p.reason && ` · ${p.reason}`}
                </span>
              </span>
              <Tag tone={p.status === 'active' ? 'accent' : 'rule'}>{copy.mine.status[p.status]}</Tag>
            </li>
          ))}
        </ul>
      </DashSection>
    </>
  );
}
