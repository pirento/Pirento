// Intern's home: pick a live track and see its exam (questions, minutes, pass mark), then the open roles.
import {useState} from 'react';
import {EXAM_RULES} from '@pirento/shared';
import {Button} from '../../../components/ui/Button';
import {chip} from '../../../components/ui/chip';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {productHome} from '../../../data/site';
import {useApi} from '../../../lib/api/useApi';
import {Openings} from '../Openings';

const copy = productHome.internTracks;

export function InternTracks({n}) {
  const tracks = useApi('/learning/tracks').data ?? [];
  const [pick, setPick] = useState(null);
  const t = tracks.find((x) => x.slug === pick) ?? tracks[0];
  const facts = [
    [copy.questions, t?.questions ?? EXAM_RULES.questions],
    [copy.minutes, t?.minutes ?? EXAM_RULES.minutes],
    [copy.pass, `${t?.passPercent ?? EXAM_RULES.passPercent}%`],
    [copy.retry, copy.hours(EXAM_RULES.retryHours)],
  ];
  return (
    <Section id="tracks">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      {tracks.length > 0 && (
        <div className="mt-12 flex flex-wrap gap-2" role="group" aria-label={copy.label}>
          {tracks.map((x) => (
            <button
              key={x.slug}
              type="button"
              aria-pressed={x === t}
              onClick={() => setPick(x.slug)}
              className={chip(x === t)}
            >
              {x.name}
            </button>
          ))}
        </div>
      )}
      <div className="mt-8 rounded-[22px] border border-rule bg-paper p-8 md:p-10" data-reveal>
        {t && <h3 className="text-2xl">{t.name}</h3>}
        <dl className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="num mt-2 text-3xl!">{value}</dd>
            </div>
          ))}
        </dl>
        <Button to="/intern/dashboard/exams" className="mt-8">
          {copy.start}
        </Button>
      </div>
      <Openings />
    </Section>
  );
}
