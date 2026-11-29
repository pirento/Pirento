// /capital/join/:code, where a shop's QR leads: the customer sees the shop, signs in and joins it themselves.
import {useRef, useState} from 'react';
import {useParams} from 'react-router-dom';
import {PageHero} from '../../../components/PageHero';
import {Button} from '../../../components/ui/Button';
import {capitalBusiness} from '../../../data/site';
import {api} from '../../../lib/api/client';
import {useSession} from '../../../lib/api/session';
import {useApi} from '../../../lib/api/useApi';
import {usePageMotion} from '../../../lib/motion';
import {usePageMeta} from '../../../lib/page';
import {Note} from '../parts';

const copy = capitalBusiness.join;

export function CapitalJoin() {
  const {code} = useParams();
  const ref = useRef(null);
  const {user} = useSession();
  const shop = useApi(`/capital/business/shops/${encodeURIComponent(code)}`);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');
  usePageMotion(ref, [shop.data]);
  usePageMeta({title: copy.label, description: copy.intro});
  const join = async () => {
    setError('');
    try {
      await api(`/capital/join/${encodeURIComponent(code)}`, {method: 'POST'});
      setJoined(true);
    } catch (err) {
      setError(err.message);
    }
  };
  const name = shop.data?.shopName ?? '';
  return (
    <div ref={ref}>
      <PageHero
        label={copy.label}
        title={shop.data ? copy.title.replace('{shop}', name) : copy.label}
        intro={shop.error ? copy.notFound : copy.intro}
      >
        {shop.data && (
          <div className="mt-10 space-y-4" data-hero-fade>
            <p className="text-sm text-muted">{[shop.data.category, shop.data.city].filter(Boolean).join(' · ')}</p>
            {joined ? (
              <>
                <p role="status" className="body">
                  {copy.joined}
                </p>
                <Button to="/capital/dashboard" variant="accent">
                  {copy.open}
                </Button>
              </>
            ) : user ? (
              <Button variant="accent" onClick={join}>
                {copy.button}
              </Button>
            ) : (
              <Button to={`/login?next=${encodeURIComponent(`/capital/join/${code}`)}`} variant="accent">
                {copy.signIn}
              </Button>
            )}
            <Note error={error} />
          </div>
        )}
      </PageHero>
    </div>
  );
}
