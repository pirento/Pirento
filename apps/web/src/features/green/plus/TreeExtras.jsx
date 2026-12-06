// Under one sponsorship in My trees: the survival checks (with the team's photo), the next check due, the planting
// spot on a small map, and for trees given to someone the link to their page.
import {useState} from 'react';
import {checksDue, GREEN_PLUS, osmEmbed, osmLink, pointOf} from '@pirento/shared';
import {greenPlus} from '../../../data/site';
import {saveFile} from '../../../lib/api/binary';
import {formatDay} from '../../../lib/format';

const copy = greenPlus;

export function TreeExtras({order}) {
  const [note, setNote] = useState('');
  const f = order.fulfilment;
  const point = f && pointOf(f);
  const due = f?.plantedOn ? checksDue(f.plantedOn, order.checks)[0] : null;
  const link = order.greenGift?.token && `${window.location.origin}/green/gift/${order.greenGift.token}`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNote(copy.gift.copied);
    } catch {
      setNote(link);
    }
  };
  if (!f?.site && !order.intake?.giftName) return null;
  return (
    <div className="mt-4 space-y-4 text-sm">
      {order.intake?.giftName && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            {copy.gift.forLabel} <span className="font-medium">{order.intake.giftName}</span>
            {order.greenGift?.sentAt && <span className="text-muted"> · {copy.gift.sent}</span>}
          </span>
          {link && (
            <>
              <a href={link} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                {copy.gift.share}
              </a>
              <button onClick={copyLink} className="underline underline-offset-4">
                {copy.gift.copy}
              </button>
            </>
          )}
          {note && <span role="status">{note}</span>}
        </p>
      )}
      {f?.site && (
        <div>
          <p className="eyebrow">{copy.checks.title}</p>
          {order.checks?.length ? (
            <ul className="mt-2 space-y-1">
              {order.checks.map((c) => (
                <li key={`${c.months}-${c.at}`} className="flex flex-wrap gap-x-3">
                  <span className="tabular-nums">{copy.checks.line(c, order.quantity)}</span>
                  <span className="text-muted">{formatDay(c.at)}</span>
                  {c.note && <span className="text-muted">· {c.note}</span>}
                  {c.fileId && (
                    <button
                      onClick={() => saveFile(`/orders/${order._id}/files/${c.fileId}`, `check-${c.months}m.jpg`)}
                      className="underline underline-offset-4"
                    >
                      {copy.checks.photo}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted">{copy.checks.none(GREEN_PLUS.checkMonths)}</p>
          )}
          {due && <p className="mt-1 text-muted">{copy.checks.due(due.months, formatDay(due.on))}</p>}
        </div>
      )}
      {point && (
        <div className="overflow-hidden rounded-[14px] border border-rule">
          <iframe title={`Map of ${f.site}`} src={osmEmbed(point, 0.01)} loading="lazy" className="block h-48 w-full" />
          <a
            href={osmLink(point)}
            target="_blank"
            rel="noreferrer"
            className="block px-4 py-2 underline-offset-4 hover:underline"
          >
            {copy.map.open}
          </a>
        </div>
      )}
    </div>
  );
}
