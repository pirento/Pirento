// Small pieces the Pirento Black books pages share: a labelled select, a saved-or-error line and ₹ from paise.
import {inr} from '../../../lib/format';

export const rs = (paise) => inr((paise ?? 0) / 100);
export const toPaise = (v) => (v === '' || v == null ? undefined : Math.round(Number(v) * 100));
export const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

export function Select({label, children, ...rest}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <select
        className="mt-2 block w-full rounded-[14px] border border-rule bg-paper px-3 py-3 text-base outline-none focus:border-ink"
        {...rest}
      >
        {children}
      </select>
    </label>
  );
}

export function Note({note}) {
  if (!note) return null;
  return (
    <p role={note.startsWith('⚠') ? 'alert' : 'status'} className="text-sm">
      {note}
    </p>
  );
}
