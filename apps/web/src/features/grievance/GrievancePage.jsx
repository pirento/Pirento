// /grievance: anyone writes to the grievance officer (support's POST /support/grievances); the officer's name and
// contact are admin's (catalog settings), the times are GRIEVANCE from @pirento/shared.
import {useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {GRIEVANCE, GRIEVANCE_TOPICS} from '@pirento/shared';
import {PageHero} from '../../components/PageHero';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Section} from '../../components/ui/Heading';
import {TextArea} from '../../components/ui/TextArea';
import {grievancePage as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {usePageMotion} from '../../lib/motion';
import {usePageMeta} from '../../lib/page';

const EMPTY = {name: '', email: '', phone: '', topic: 'order', ref: '', text: '', website: ''};

export function Grievance() {
  const ref = useRef(null);
  usePageMotion(ref);
  usePageMeta({title: 'Grievance officer', description: 'Write to Pirento’s grievance officer.'});
  const settings = useApi('/catalog/settings');
  const officer = settings.data?.officer;
  const [form, setForm] = useState(EMPTY);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({...form, [k]: e.target.value});
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api('/support/grievances', {method: 'POST', body: form});
      setSent(data.grievanceNo);
      setForm(EMPTY);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div ref={ref}>
      <PageHero label={copy.label} title={copy.title} hl="handled it?" intro={copy.intro} />
      <Section className="pt-0! md:pt-0!">
        <div className="grid max-w-5xl gap-10 md:grid-cols-[1fr_2fr]">
          <aside data-reveal className="space-y-4 text-sm">
            <p className="font-medium">{copy.times(GRIEVANCE.ackHours, GRIEVANCE.resolveDays)}</p>
            <div className="rounded-[22px] border border-rule p-5">
              <p className="eyebrow">{copy.officer}</p>
              {officer ? (
                <div className="mt-3 space-y-1">
                  <p className="font-medium">{officer.name}</p>
                  {officer.title && <p className="text-muted">{officer.title}</p>}
                  <p>
                    <a href={`mailto:${officer.email}`} className="underline underline-offset-4">
                      {officer.email}
                    </a>
                  </p>
                  {officer.phone && <p>{officer.phone}</p>}
                </div>
              ) : (
                <p className="mt-3 text-muted">{copy.noOfficer}</p>
              )}
            </div>
            <p className="text-muted">
              {copy.supportFirst}{' '}
              <Link to="/support" className="underline underline-offset-4">
                /support
              </Link>
            </p>
          </aside>
          <form data-reveal onSubmit={submit} className="space-y-5">
            {sent && (
              <p role="status" className="rounded-[14px] bg-tint p-4">
                {copy.sent(sent)}
              </p>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={copy.fields.name} required maxLength={100} value={form.name} onChange={set('name')} />
              <Field
                label={copy.fields.email}
                type="email"
                required
                maxLength={200}
                value={form.email}
                onChange={set('email')}
              />
              <Field
                label={copy.fields.phone}
                inputMode="tel"
                maxLength={20}
                value={form.phone}
                onChange={set('phone')}
              />
              <label className="block">
                <span className="text-sm font-medium">{copy.fields.topic}</span>
                <select
                  value={form.topic}
                  onChange={set('topic')}
                  className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base"
                >
                  {GRIEVANCE_TOPICS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Field label={copy.fields.ref} maxLength={40} value={form.ref} onChange={set('ref')} />
            <TextArea
              label={copy.fields.text}
              required
              minLength={20}
              maxLength={4000}
              rows={6}
              value={form.text}
              onChange={set('text')}
            />
            {/* Never shown to people: only bots fill it in. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
              value={form.website}
              onChange={set('website')}
            />
            {error && (
              <p role="alert" className="text-sm">
                ⚠ {error}
              </p>
            )}
            <Button disabled={busy}>{copy.send}</Button>
          </form>
        </div>
      </Section>
    </div>
  );
}
