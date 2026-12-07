// A plain table for admin lists: scrolls sideways on small screens instead of squashing. With `csvName`, a
// button saves the rows on screen as a CSV (a column's `csv(row)` gives its text, else a plain-text cell).

const csvCell = (v) => {
  const s = String(v ?? '').replace(/^([=+\-@])/, "'$1"); // never a spreadsheet formula
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function saveCsv(name, columns, rows) {
  const cols = columns.filter((c) => c.label);
  const text = (c, r) => {
    if (c.csv) return c.csv(r);
    const v = c.cell(r);
    return typeof v === 'string' || typeof v === 'number' ? v : '';
  };
  const body = [cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => text(c, r)))]
    .map((l) => l.map(csvCell).join(','))
    .join('\n');
  const url = URL.createObjectURL(new Blob([body], {type: 'text/csv'}));
  Object.assign(document.createElement('a'), {href: url, download: name}).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataTable({columns, rows, rowKey = (r) => r._id, empty = 'Nothing here yet.', error, csvName}) {
  if (error) return <p className="body py-6">⚠ {error.message}</p>;
  if (!rows) return <p className="body py-6 text-muted">Loading…</p>;
  if (rows.length === 0) return <p className="body py-6">{empty}</p>;
  const table = (
    <div className="overflow-x-auto rounded-[18px] border border-rule">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="bg-stone text-xs tracking-[0.08em] text-muted uppercase">
          <tr>
            {columns.map((c) => (
              <th key={c.label} scope="col" className={`px-4 py-3 font-medium ${c.right ? 'text-right' : ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} className="border-t border-rule">
              {columns.map((c) => (
                <td key={c.label} className={`px-4 py-3 align-top ${c.right ? 'text-right tabular-nums' : ''}`}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  if (!csvName) return table;
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => saveCsv(csvName, columns, rows)}
        className="text-sm underline underline-offset-4"
      >
        Download these {rows.length} rows as CSV
      </button>
      {table}
    </div>
  );
}
