// Pirento Black's documents as A4 PDFs, built by hand (plain text needs no PDF library): a title, numbered pages,
// a footer with the verification code on every page, and for a preview a red watermark drawn over each page.
// Helvetica speaks Latin-1 only, so documents are in English (rupees as "Rs").
import {PREVIEW_MARK} from '@pirento/shared';

const W = 595;
const H = 842;
const LINES = 54; // body lines a page holds at 10 pt
const latin1 = (s) =>
  String(s ?? '')
    .replace(/₹/g, 'Rs ')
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

/** Body lines: each paragraph wrapped, a blank line between paragraphs. */
const bodyLines = (paragraphs) => paragraphs.flatMap((p, i) => [...(i ? [''] : []), ...wrap(p)]);

export function docPdf({title, paragraphs, code, preview = false}) {
  const lines = bodyLines(paragraphs);
  const pages = [];
  for (let i = 0; i < Math.max(lines.length, 1); i += LINES) pages.push(lines.slice(i, i + LINES));
  const n = pages.length;
  const streams = pages.map((body, p) => {
    const ops = [];
    let y = H - 72;
    if (p === 0) {
      ops.push(`BT /F2 14 Tf 48 ${y} Td (${esc(title)}) Tj ET`);
      y -= 28;
    }
    for (const line of body) {
      ops.push(`BT /F1 10 Tf 48 ${y} Td (${esc(line)}) Tj ET`);
      y -= 13;
    }
    const foot = `${code ? `Pirento Black · ${code} · check it at pirento.com/verify` : 'Pirento Black'} · page ${p + 1} of ${n}`;
    ops.push(`BT /F1 8 Tf 48 36 Td (${esc(foot)}) Tj ET`);
    if (preview) {
      // Red, turned 45 degrees, three times down the page, over the text.
      ops.push('1 0 0 rg');
      for (const yy of [220, 440, 660])
        ops.push(`BT /F2 44 Tf 0.7071 0.7071 -0.7071 0.7071 110 ${yy} Tm (${esc(PREVIEW_MARK)}) Tj ET`);
      ops.push(`BT /F2 10 Tf 48 ${H - 40} Td (${esc(`${PREVIEW_MARK} - words are cut until it is paid for`)}) Tj ET`);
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
