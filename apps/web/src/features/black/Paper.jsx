// A Pirento Black document drawn as an A4 sheet from the same layout blocks the PDF prints (layoutDoc in
// @pirento/shared), so what the person sees while typing is the page they get. Unpaid sheets carry the red mark.
import {PREVIEW_MARK} from '@pirento/shared';

function Block({b}) {
  if (b.k === 'title')
    return <h3 className="text-center text-[1.15em] font-semibold tracking-wide uppercase">{b.t}</h3>;
  if (b.k === 'center') return <p className="text-center font-semibold">{b.t}</p>;
  if (b.k === 'h') return <p className="pt-2 font-semibold">{b.t}</p>;
  if (b.k === 'right') return <p className="text-right font-semibold">{b.t}</p>;
  if (b.k === 'box') return <div className="min-h-[7em] border border-ink/60 p-3 text-[0.85em] text-muted">{b.t}</div>;
  if (b.k === 'sign')
    return (
      <div className="grid grid-cols-2 gap-x-8 gap-y-8 pt-10">
        {b.who.map((s) => (
          <div key={s.label} className="min-w-0 border-t border-ink/60 pt-1.5 text-[0.85em]">
            <p className="font-semibold break-words">{s.label}</p>
            {s.name && <p className="break-words text-muted">{s.name}</p>}
          </div>
        ))}
      </div>
    );
  return <p className="break-words whitespace-pre-line">{b.t}</p>;
}

/** `large` is the full-screen reading size; the default fits beside the questions. */
export function Paper({blocks, marked, large = false}) {
  return (
    <div
      // aspect-ratio with visible overflow still grows with long text, so a long draft runs on as a taller sheet
      className={`relative mx-auto aspect-[1/1.414] w-full border border-rule bg-paper text-ink shadow-lg ${
        large
          ? 'max-w-[52rem] p-8 text-[15px] leading-7 md:p-16'
          : 'p-5 text-[12px] leading-relaxed md:p-10 md:text-[13px]'
      }`}
    >
      {marked && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex overflow-hidden flex-col items-center justify-around select-none"
        >
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="-rotate-30 text-[2.2em] font-bold tracking-widest whitespace-nowrap text-mark opacity-30"
            >
              {PREVIEW_MARK}
            </span>
          ))}
        </div>
      )}
      <article className={`space-y-3 ${marked ? 'select-none' : ''}`}>
        {blocks.map((b, i) => (
          <Block key={i} b={b} />
        ))}
      </article>
    </div>
  );
}
