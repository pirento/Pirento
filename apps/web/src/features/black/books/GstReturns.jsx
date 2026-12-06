// Black → GST returns: one month's GSTR-1 and GSTR-3B figures counted from the person's own books, what still needs
// their eye, the due dates, the GSTR-1 JSON for the GST portal's offline tool, and filing either return through a GST
// Suvidha Provider (FileReturn) once its keys are set; or the person books our team.
import {useState} from 'react';
import {Button} from '../../../components/ui/Button';
import {blackBooks} from '../../../data/site';
import {saveFile} from '../../../lib/api/binary';
import {useApi} from '../../../lib/api/useApi';
import {FileReturn} from './FileReturn';
import {Note, Select, rs, today} from './ui';

const copy = blackBooks.gst;
const HEADS = ['igst', 'cgst', 'sgst'];
const longDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', timeZone: 'UTC'});

// The last twelve months, newest first, starting with the month before this one (the one usually being filed).
function months() {
  const [y, m] = today().split('-').map(Number);
  return Array.from({length: 12}, (_, i) => {
    const d = new Date(Date.UTC(y, m - 2 - i, 1));
    return d.toISOString().slice(0, 7);
  });
}
const monthName = (ym) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', {month: 'long', year: 'numeric', timeZone: 'UTC'});

export function GstReturns() {
  const list = months();
  const [month, setMonth] = useState(list[0]);
  const r = useApi(`/black/books/gst?month=${month}`);
  const [note, setNote] = useState('');
  const d = r.data;
  const s = d?.gstr1.summary;
  const empty = s && !s.b2b.count && !s.b2cs.count && !HEADS.some((h) => d.gstr3b.itc[h]);
  return (
    <div className="space-y-10">
      <p className="body -mt-2">{copy.intro}</p>
      <div className="max-w-xs">
        <Select label={copy.month} value={month} onChange={(e) => setMonth(e.target.value)}>
          {list.map((m) => (
            <option key={m} value={m}>
              {monthName(m)}
            </option>
          ))}
        </Select>
      </div>
      {r.error && <p className="text-muted">⚠ {r.error.message}</p>}
      {d && (
        <>
          <p className="text-sm">{copy.due(longDate(d.due.gstr1), longDate(d.due.gstr3b))}</p>
          {empty && <p className="text-muted">{copy.empty}</p>}

          {d.gstr1.problems.length > 0 && (
            <section className="space-y-3">
              <p className="eyebrow">{copy.problems}</p>
              <ul className="space-y-2 text-sm">
                {d.gstr1.problems.map((p) => (
                  <li key={p} className="break-words">
                    ⚠ {p}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-4">
            <p className="eyebrow">{copy.gstr1}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {['b2b', 'b2cs'].map((k) => (
                <div key={k} className="rounded-[18px] border border-rule p-4">
                  <p className="text-sm text-muted">{copy[k]}</p>
                  <p className="mt-1 text-xl tabular-nums">{rs(s[k].taxable)}</p>
                  <p className="mt-1 text-xs text-muted">{copy.counts(s[k].count, rs(s[k].tax))}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                icon={null}
                onClick={() =>
                  saveFile(
                    `/black/books/gst/gstr1.json?month=${month}`,
                    `GSTR1_${month.slice(5)}${month.slice(0, 4)}.json`,
                  ).catch((e) => setNote(`⚠ ${e.message}`))
                }
              >
                {copy.json}
              </Button>
            </div>
            <Note note={note} />
            <p className="text-xs text-muted">{copy.jsonNote}</p>
          </section>

          <section className="space-y-3">
            <p className="eyebrow">{copy.gstr3b}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-sm">
                <thead>
                  <tr className="border-b border-rule text-left text-muted">
                    {copy.cols.map((c, i) => (
                      <th key={c} scope="col" className={`py-2 pr-3 font-normal ${i ? 'text-right' : ''}`}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {['outward', 'itc', 'net'].map((row) => (
                    <tr key={row} className={`border-b border-rule ${row === 'net' ? 'font-medium' : ''}`}>
                      <th scope="row" className="py-2 pr-3 text-left font-normal">
                        {copy.rows[row]}
                      </th>
                      {HEADS.map((h) => (
                        <td key={h} className="py-2 pr-3 text-right tabular-nums">
                          {rs(d.gstr3b[row][h])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted">{copy.netNote}</p>
          </section>
        </>
      )}

      <FileReturn key={month} kind="gst" period={month} gstin={d?.gstin} />
      <section className="space-y-3 rounded-[18px] border border-rule p-5">
        <p className="font-medium">{copy.file.title}</p>
        <p className="text-sm text-muted">{copy.file.body}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button to="/checkout/black-gst">{copy.file.team}</Button>
        </div>
      </section>
      <p className="text-xs text-muted">{copy.caveat}</p>
    </div>
  );
}
