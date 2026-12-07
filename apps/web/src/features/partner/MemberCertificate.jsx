// One → Certificate: the member's certificate, to print or save as PDF, with the number and QR anyone checks on Verify.
import {Printer} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import {getProduct, oneCertNo} from '@pirento/shared';
import {SiteLogo} from '../../components/layout/PirentoLogo';
import {appDashboards, brand} from '../../data/site';
import {useApi} from '../../lib/api/useApi';
import {formatDay} from '../../lib/format';

const copy = appDashboards.one.certificate;

export function MemberCertificate({me}) {
  const number = oneCertNo(me.code);
  const {data, error} = useApi(`/orders/one/certificates/${number}`);
  if (error) return <p className="body">⚠ {error.message}</p>;
  if (!data) return <div className="min-h-96" />;
  const link = `https://pirento.com/verify/${number}`;
  const trained = data.trained.map((s) => getProduct(s)?.name ?? s);
  return (
    <div>
      {data.ended && (
        <p role="status" className="no-print mb-6 max-w-2xl rounded-[18px] border border-ink p-5 text-sm">
          {data.ended === 'removed' ? copy.removed(formatDay(me.removed?.at), me.removed?.reason ?? '') : copy.bharatId}
        </p>
      )}
      <div className="no-print mb-8 flex justify-end">
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full border border-rule px-5 py-2.5 text-sm hover:border-ink"
        >
          <Printer aria-hidden className="size-4" /> {copy.print}
        </button>
      </div>
      <article className="mx-auto max-w-3xl rounded-[22px] border-2 border-ink bg-paper p-6 text-center sm:p-12">
        <SiteLogo brand="one" alt="Pirento One" className="mx-auto h-12 w-auto" />
        <p className="eyebrow mt-8">{copy.issuer}</p>
        <p className="mt-3 text-[clamp(1.75rem,4vw,2.75rem)] leading-tight">{copy.heading}</p>
        <p className="mt-10 text-muted">{copy.certifies}</p>
        <p className="display mt-3 text-[clamp(1.75rem,4vw,2.5rem)] break-words">{data.name || '—'}</p>
        <p className="mx-auto mt-6 max-w-xl text-muted">{copy.line}</p>
        <p className="mt-4 text-sm text-muted">
          {trained.length ? `${copy.trained} ${trained.join(', ')}.` : copy.noTraining}
        </p>
        <dl className="mx-auto mt-10 grid max-w-xl gap-4 border-y border-rule py-6 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Certificate</dt>
            <dd className="mt-1 font-medium tabular-nums">{number}</dd>
          </div>
          <div>
            <dt className="text-muted">Bharat ID</dt>
            <dd className="mt-1 font-medium tabular-nums">••••{data.last4}</dd>
          </div>
          <div>
            <dt className="text-muted">Member since</dt>
            <dd className="mt-1 font-medium">{formatDay(data.since)}</dd>
          </div>
        </dl>
        <div className="mt-8 flex flex-col items-center gap-3">
          <QRCodeSVG value={link} size={96} bgColor="transparent" fgColor="currentColor" title={`Verify ${number}`} />
          <p className="text-sm text-muted">
            {copy.verify} <span className="break-all text-ink">pirento.com/verify/{number}</span>
          </p>
        </div>
        <p className="mx-auto mt-8 max-w-xl text-xs text-muted">{copy.note}</p>
        <p className="mt-4 text-xs text-muted">{brand.legalName}</p>
      </article>
    </div>
  );
}
