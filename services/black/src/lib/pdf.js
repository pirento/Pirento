// Pirento Black's documents as A4 PDFs, built by hand (plain text needs no PDF library) from the same blocks the
// browser previews: numbered pages, a footer with the verification code on every page, and for a preview a red
// watermark drawn over each page.
// Helvetica speaks Latin-1 only, so documents are in English (rupees as "Rs.") and answers are checked to be so.
import {PREVIEW_MARK} from '@pirento/shared';

const W = 595;
const H = 842;
const latin1 = (s) =>
  String(s ?? '')
    .replace(/₹\s?/g, 'Rs. ')
    .replace(/█/g, '#')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const esc = (s) => latin1(s).replace(/[\\()]/g, (c) => `\\${c}`);

/** Splits text into lines of at most `width` characters, at spaces. */
export function wrap(text, width = 95) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && `${line} ${word}`.length > width) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  out.push(line);
  return out;
}

const M = 56; // page margin
const TEXT = 10;
const LEAD = 14;
// Helvetica is about half its size wide per character on average; enough to centre and right-align plain text.
const widthOf = (text, size) => latin1(text).length * size * 0.5;
const fits = (size) => Math.floor((W - 2 * M) / (size * 0.5));

/**
 * The page's blocks (from layoutDoc in @pirento/shared) as positioned lines: titles centred and bold, paragraphs
 * wrapped (a newline in a block starts a line), signatures side by side over a rule, a notary box drawn as a frame.
 */
function linesOf(blocks) {
  const out = [];
  const text = (t, {size = TEXT, bold = false, align = 'left', gap = 0} = {}) => {
    const lines = String(t)
      .split('\n')
      .flatMap((l) => wrap(l, fits(size)));
    lines.forEach((l, i) => out.push({t: l, size, bold, align, h: (i ? LEAD : LEAD + gap) * (size / TEXT)}));
  };
  for (const b of blocks) {
    if (b.k === 'title') text(b.t, {size: 13, bold: true, align: 'center', gap: 6});
    else if (b.k === 'center') text(b.t, {bold: true, align: 'center', gap: 8});
    else if (b.k === 'h') text(b.t, {bold: true, gap: 12});
    else if (b.k === 'right') text(b.t, {bold: true, align: 'right', gap: 10});
    else if (b.k === 'p') text(b.t, {gap: 8});
    else if (b.k === 'box') out.push({box: b.t, h: 90});
    else if (b.k === 'sign') for (let i = 0; i < b.who.length; i += 2) out.push({sign: b.who.slice(i, i + 2), h: 70});
  }
  return out;
}

export function docPdf({title, blocks, code, preview = false}) {
  const lines = linesOf(blocks ?? [{k: 'title', t: title}]);
  const pages = [[]];
  let room = H - 2 * M - 20;
  for (const l of lines) {
    if (l.h > room && pages.at(-1).length) {
      pages.push([]);
      room = H - 2 * M - 20;
    }
    pages.at(-1).push(l);
    room -= l.h;
  }
  const n = pages.length;
  const streams = pages.map((page, p) => {
    const ops = [];
    let y = H - M;
    for (const l of page) {
      y -= l.h;
      if (l.box) {
        ops.push(`0.5 w ${M} ${y} ${W - 2 * M} ${l.h - 10} re S`);
        ops.push(`BT /F1 9 Tf ${M + 8} ${y + l.h - 26} Td (${esc(l.box)}) Tj ET`);
      } else if (l.sign) {
        l.sign.forEach((s, i) => {
          const x = M + i * ((W - 2 * M) / 2);
          ops.push(`0.5 w ${x} ${y + 34} m ${x + 200} ${y + 34} l S`);
          ops.push(`BT /F2 9 Tf ${x} ${y + 22} Td (${esc(s.label)}) Tj ET`);
          if (s.name) ops.push(`BT /F1 9 Tf ${x} ${y + 10} Td (${esc(s.name)}) Tj ET`);
        });
      } else {
        const x =
          l.align === 'center'
            ? (W - widthOf(l.t, l.size)) / 2
            : l.align === 'right'
              ? W - M - widthOf(l.t, l.size)
              : M;
        ops.push(`BT /${l.bold ? 'F2' : 'F1'} ${l.size} Tf ${Math.max(M, x).toFixed(1)} ${y} Td (${esc(l.t)}) Tj ET`);
      }
    }
    const foot = `${code ? `Pirento Black · ${code} · check it at pirento.com/verify` : 'Pirento Black'} · page ${p + 1} of ${n}`;
    ops.push(`BT /F1 8 Tf ${M} 30 Td (${esc(foot)}) Tj ET`);
    if (preview) {
      // Red, turned 45 degrees, three times down the page, over the text.
      ops.push('1 0 0 rg');
      for (const yy of [220, 440, 660])
        ops.push(`BT /F2 44 Tf 0.7071 0.7071 -0.7071 0.7071 110 ${yy} Tm (${esc(PREVIEW_MARK)}) Tj ET`);
      ops.push(`BT /F2 10 Tf ${M} ${H - 30} Td (${esc(`${PREVIEW_MARK} - words are cut until it is paid for`)}) Tj ET`);
      ops.push('0 0 0 rg');
    }
    return ops.join('\n');
  });
  // Objects: 1 catalog, 2 pages, 3-4 fonts, then a page and its contents for each page.
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${streams.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];
  streams.forEach((stream, i) => {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
    );
    objects.push(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
