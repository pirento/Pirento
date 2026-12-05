// The team's part of a Giftox order in the queue: send the logo mockup for approval, and take off a recipient who
// never gave an address. The card's message and delivery date are among the order's answers.
import {useState} from 'react';
import {brandingStep} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';

const copy = giftoxCopy.admin;

export function StaffGiftDesk({order, onChange}) {
  const [error, setError] = useState('');
  if (order.product !== 'giftox' || !['paid', 'in_progress'].includes(order.status)) return null;
  const waiting = (order.recipients ?? []).filter((r) => r.status === 'address');
  if (!order.branding && waiting.length === 0) return null;
  const act = async (path, method = 'POST') => {
    setError('');
    try {
      await api(path, {method});
      onChange();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <div className="grid gap-8 md:grid-cols-2">
      {order.branding && (
        <div>
          <p className="eyebrow">{giftoxCopy.order.branding}</p>
          <p className="mt-3 text-sm">{brandingStep(order.branding.step)?.label}</p>
          {order.branding.note && <p className="mt-2 text-sm text-muted">“{order.branding.note}”</p>}
          {order.branding.step === 'mockup' && (
            <>
              <p className="mt-3 text-sm text-muted">{copy.mockupNote}</p>
              <Button
                variant="outline"
                icon={null}
                className="mt-4"
                onClick={() => act(`/orders/staff/${order._id}/branding`, 'PATCH')}
              >
                {copy.sendMockup}
              </Button>
            </>
          )}
        </div>
      )}
      {waiting.length > 0 && (
        <div>
          <p className="eyebrow">{copy.waiting}</p>
          <ul className="mt-3 border-t border-rule text-sm">
            {waiting.map((r) => (
              <li key={r._id} className="flex items-center justify-between gap-3 border-b border-rule py-2.5">
                <span>
                  {r.name} · {r.mobile}
                </span>
                <button
                  onClick={() =>
                    confirm(`${copy.takeOff} ${r.name}?`) &&
                    act(`/orders/staff/${order._id}/recipients/${r._id}/cancel`)
                  }
                  className="text-muted underline underline-offset-4 hover:text-ink"
                >
                  {copy.takeOff}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm md:col-span-2">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
