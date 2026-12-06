// Legal home: who runs the service and how to reach the team (COMPANY and OFFICE in @pirento/shared).
import {COMPANY, LEGAL_HOME_CHECKED, OFFICE} from '@pirento/shared';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {legalHome} from '../../../data/site';

const copy = legalHome.office;

export function Office({n}) {
  const rows = [
    [copy.hours, OFFICE.hours],
    [
      copy.whatsapp,
      <a href={`https://wa.me/${OFFICE.whatsapp}`} className="underline underline-offset-4">
        {OFFICE.whatsappShown}
      </a>,
    ],
    [
      copy.email,
      <a href={`mailto:${COMPANY.supportEmail}`} className="underline underline-offset-4">
        {COMPANY.supportEmail}
      </a>,
    ],
    [copy.company, COMPANY.legalName],
    [copy.cin, COMPANY.cin],
    [copy.gstin, COMPANY.gstin],
  ];
  const checked = new Date(`${LEGAL_HOME_CHECKED}T00:00:00Z`).toLocaleDateString('en-IN', {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
  return (
    <Section id="company">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeader n={n} label={copy.label} title={copy.title} />
        </div>
        <div className="lg:col-span-7">
          <dl className="border-t border-rule">
            {rows.map(([k, v]) => (
              <div key={k} className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[10rem_1fr]" data-reveal>
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-muted">{copy.checked(checked)}</p>
        </div>
      </div>
    </Section>
  );
}
