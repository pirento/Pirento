// Giftox → For companies: how a company gifts (GSTIN, a list, its logo), the financial year's orders as CSV for its
// accounts, and a quote for a large order as a support ticket.
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {financialYear} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {giftoxCopy} from '../../data/site';
import {api} from '../../lib/api/client';
import {saveFile} from '../../lib/api/binary';

const copy = giftoxCopy.business;

export function ForCompanies() {
  // The financial year's starting calendar year, this one and the two before.
  const now = 2000 + Number(financialYear().slice(0, 2));
  const [fy, setFy] = useState(now);
  const [form, setForm] = useState({count: '', box: '', company: '', note: ''});
  const [sent, setSent] = useState(null);
  const [error, setError] = useState('');
  const download = () =>
    saveFile(`/orders/giftox/statement?fy=${fy}`, `giftox-${fy}-${String(fy + 1).slice(2)}.csv`).catch((e) =>
      setError(e.message),
    );
  const ask = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const ticket = await api('/orders/giftox/quote', {
        method: 'POST',
        body: {...form, count: Number(form.count)},
      });
      setSent(ticket.ticketNo);
    } catch (err) {
      setError(err.message);
    }
  };
  const set = (k) => (e) => setForm({...form, [k]: e.target.value});

  return (
    <div className="space-y-14">
      <p className="body -mt-2">{copy.intro}</p>
      <ol className="grid gap-4 md:grid-cols-3">
        {copy.steps.map(([title, body, to], i) => (
          <li key={title}>
            <Link
              to={to}
              className="flex h-full flex-col rounded-[18px] border border-rule p-5 transition-colors hover:border-ink"
            >
              <span className="text-sm text-muted tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              <span className="mt-4 font-medium">{title}</span>
              <span className="mt-1 text-sm text-muted">{body}</span>
            </Link>
          </li>
        ))}
      </ol>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="rounded-[22px] border border-rule p-6 md:p-8">
          <p className="eyebrow">{copy.statement}</p>
          <p className="mt-3 text-sm text-muted">{copy.statementNote}</p>
          <label className="mt-5 block">
            <span className="text-sm font-medium">Financial year</span>
            <select
              value={fy}
              onChange={(e) => setFy(Number(e.target.value))}
              className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-4 py-3 text-base focus:border-ink"
            >
              {[now, now - 1, now - 2].map((y) => (
                <option key={y} value={y}>
                  {y}–{String(y + 1).slice(2)}
                </option>
              ))}
            </select>
          </label>
          <Button type="button" variant="outline" icon={null} className="mt-5" onClick={download}>
            {copy.download}
          </Button>
        </div>

        <form onSubmit={ask} className="space-y-5 rounded-[22px] border border-rule p-6 md:p-8">
          <p className="eyebrow">{copy.quote}</p>
          <p className="text-sm text-muted">{copy.quoteNote}</p>
          {sent ? (
            <p role="status">{copy.sent(sent)}</p>
          ) : (
            <>
              <Field label={copy.count} type="number" min={1} required value={form.count} onChange={set('count')} />
              <Field label={copy.which} maxLength={120} value={form.box} onChange={set('box')} />
              <Field label={copy.company} maxLength={120} value={form.company} onChange={set('company')} />
              <TextArea
                label={copy.note}
                required={false}
                rows={3}
                maxLength={1000}
                value={form.note}
                onChange={set('note')}
              />
              <Button type="submit" variant="accent" icon={null} disabled={!(Number(form.count) > 0)}>
                {copy.send}
              </Button>
            </>
          )}
        </form>
      </div>
      {error && (
        <p role="alert" className="text-sm">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
