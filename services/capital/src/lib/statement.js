// The final document of a bill or a P2P loan: who, what and when, as a one-page PDF the person signs with Aadhaar
// eSign on Digio (or keeps, when they confirmed it with their Bharat ID PIN).
import {rupees} from './money.js';

const W = 595; // A4 in points
const H = 842;
const latin1 = (s) =>
  String(s ?? '')
    .replace(/₹/g, 'Rs ')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const esc = (s) => latin1(s).replace(/[\\()]/g, (c) => `\\${c}`);
const day = (d) =>
  new Date(d).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata'});

/** The lines of the document: also what the web page shows, so both say the same. */
export function statementLines({bill, payer, payee, entries = []}) {
  const lines = [
    bill.kind === 'p2p'
      ? `Pirento Capital - P2P udhar #${bill.no}`
      : `Pirento Capital - Bill #${bill.no} for ${bill.month}`,
    '',
    `Payer: ${payer.name} (Bharat ID ${payer.bharatId ?? '-'})`,
    `${bill.kind === 'p2p' ? 'Lender' : 'Shop'}: ${payee}`,
    `Amount: ${rupees(bill.total)}`,
    `Due on: ${day(bill.dueAt)}`,
    '',
  ];
  for (const e of entries) lines.push(`${day(e.approvedAt)}  ${rupees(e.amount)}  ${e.note || ''}`);
  lines.push(
    '',
    'I confirm each amount above was approved by me with my Bharat ID PIN, and I agree that the total is taken from my',
    'Pirento wallet on the due date, or from my bank account through my eNACH mandate if the wallet is short.',
    'If it stays unpaid, it is a default: my Bharat ID may be suspended and my credit profile shows it until I pay.',
    'No interest is charged by Pirento. Pirento records and collects this udhar; it does not lend the money.',
  );
  return lines;
}

/** A one-page PDF built by hand: a few text lines need no PDF library. */
export function statementPdf(lines) {
  const ops = [];
  let y = H - 72;
  for (const [i, line] of lines.slice(0, 48).entries()) {
    const size = i === 0 ? 16 : 10;
    ops.push(`BT /${i === 0 ? 'F2' : 'F1'} ${size} Tf 48 ${y} Td (${esc(line)}) Tj ET`);
    y -= size + 6;
  }
  const stream = ops.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
  ];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = Buffer.byteLength(out, 'latin1');
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
