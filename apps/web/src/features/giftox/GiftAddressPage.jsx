// /gift/:token: a recipient of a Giftox order gives their own address from the link texted to them. No sign-in; the
// page shows who it is from and what is coming, never the price, and the sender never sees the address.
import {useRef, useState} from 'react';
import {useParams} from 'react-router-dom';
import {PageHero} from '../../components/PageHero';
import {Button} from '../../components/ui/Button';
import {Section} from '../../components/ui/Heading';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDay} from '../../lib/format';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';
import {AddressFields} from './GiftOrder';

const copy = giftoxCopy.address;

export function GiftAddressPage() {
  const {token} = useParams();
  const gift = useApi(`/orders/gift/${encodeURIComponent(token)}`);
  const [a, setA] = useState({address: '', pincode: '', state: ''});
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  usePageMotion(ref, [Boolean(gift.data)]);
  usePageMeta({title: 'A gift for you — Giftox'});
  const send = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api(`/orders/gift/${encodeURIComponent(token)}`, {method: 'POST', body: a});
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  const g = gift.data;

  return (
    <div ref={ref}>
      <PageHero label="Giftox" title={copy.title} />
      <Section className="pt-0! md:pt-0!">
        <div className="max-w-2xl" data-reveal>
          {gift.error ? (
            <p>{copy.gone}</p>
          ) : !g ? null : done ? (
            <p role="status" className="body">
              {copy.done}
            </p>
          ) : (
            <form onSubmit={send} className="space-y-6">
              <div className="body space-y-2">
                <p>{copy.hello(g.name, g.from)}</p>
                <p>{copy.box(g.box)}</p>
                {g.deliverOn && <p>{copy.when(formatDay(g.deliverOn))}</p>}
              </div>
              <p className="eyebrow">{copy.ask}</p>
              <AddressFields value={a} onChange={setA} labels={copy} />
              {error && (
                <p role="alert" className="text-sm">
                  ⚠ {error}
                </p>
              )}
              <Button type="submit" variant="accent" icon={null} disabled={busy}>
                {copy.send}
              </Button>
              <p className="text-sm text-muted">{copy.privacy}</p>
            </form>
          )}
        </div>
      </Section>
    </div>
  );
}
