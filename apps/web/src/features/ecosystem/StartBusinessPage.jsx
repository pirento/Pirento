// /start-business: the steps to open a business across Pirento, each marked from the person's own records when signed in.
import {useRef} from 'react';
import {CheckCircle2, Circle, CircleDot} from 'lucide-react';
import {START_STEPS, journeyProgress, stepState} from '@pirento/shared';
import {PageHero} from '../../components/PageHero';
import {Section} from '../../components/ui/Heading';
import {Button} from '../../components/ui/Button';
import {Tag} from '../../components/ui/Tag';
import {startBusiness as copy} from '../../data/site';
import {useApi} from '../../lib/api/useApi';
import {useSession} from '../../lib/api/session';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';
import {isStaffRole} from '../admin/adminNav';

const ICON = {done: CheckCircle2, started: CircleDot, todo: Circle};

export function StartBusiness() {
  const ref = useRef(null);
  usePageMotion(ref);
  usePageMeta({title: 'Start a business — Pirento', description: copy.intro});
  const {user} = useSession();
  const mine = user && !isStaffRole(user.role);
  const id = useApi(mine ? '/identity/me' : null);
  const orders = useApi(mine ? '/orders' : null);
  const shop = useApi(mine ? '/capital/shop' : null);
  const have = {idStatus: id.data?.status, orders: orders.data ?? [], shopStatus: shop.data?.merchant?.status};
  const {done, of} = journeyProgress(have);
  return (
    <div ref={ref}>
      <PageHero label={copy.label} title={copy.title} hl={copy.hl} intro={copy.intro}>
        {mine ? (
          <p role="status" className="mt-6 text-sm">
            {copy.progress(done, of)}
          </p>
        ) : (
          <Button to="/login?next=%2Fstart-business" variant="accent" className="mt-8">
            {copy.signIn}
          </Button>
        )}
      </PageHero>
      <Section className="pt-0! md:pt-0!">
        <ol className="max-w-3xl divide-y divide-rule rounded-[22px] border border-rule">
          {START_STEPS.map((step, i) => {
            const state = mine ? stepState(step, have) : 'todo';
            const Icon = ICON[state];
            const words = copy.steps[step.id];
            return (
              <li key={step.id} className="flex gap-4 px-5 py-6 md:px-7" data-reveal>
                <span className="mt-1 shrink-0 text-sm text-muted tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl">{words.title}</h2>
                    {step.optional && <Tag>{copy.optional}</Tag>}
                  </div>
                  <p className="body mt-2 text-base">{words.line}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <Button to={step.to} variant="outline">
                      {copy.open}
                    </Button>
                    {mine && (
                      <span className="flex items-center gap-2 text-sm">
                        <Icon aria-hidden className={`size-4 ${state === 'done' ? 'text-accent' : 'text-muted'}`} />
                        {copy.state[state]}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-6 max-w-3xl text-sm text-muted">{copy.note}</p>
      </Section>
    </div>
  );
}
