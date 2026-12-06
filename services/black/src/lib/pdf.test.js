// The hand-built PDF: pages split, the footer code on each, the watermark only on a preview.
import test from 'node:test';
import assert from 'node:assert/strict';
import {docPdf, wrap} from './pdf.js';

test('wraps at spaces', () => {
  assert.deepEqual(wrap('aa bb cc', 5), ['aa bb', 'cc']);
});

test('a long document runs to more pages, each with the code; a preview is marked', () => {
  const blocks = [
    {k: 'title', t: 'RENT AGREEMENT'},
    ...Array.from({length: 80}, (_, i) => ({k: 'p', t: `${i + 1}. The parties agree to this.\nA second line.`})),
    {
      k: 'sign',
      who: [
        {label: 'Owner', name: 'A'},
        {label: 'Tenant', name: 'B'},
        {label: 'Witness 1', name: ''},
      ],
    },
    {k: 'box', t: 'Notary'},
  ];
  const pdf = docPdf({blocks, code: 'PB-AAAA-BBBB'}).toString('latin1');
  const pages = Number(pdf.match(/\/Count (\d+)/)[1]);
  assert.ok(pages >= 3);
  assert.equal(pdf.match(/PB-AAAA-BBBB/g).length, pages);
  assert.match(pdf, /\(Witness 1\) Tj/);
  assert.match(pdf, / re S/);
  assert.doesNotMatch(pdf, /PREVIEW/);
  const preview = docPdf({blocks, preview: true}).toString('latin1');
  assert.match(preview, /PREVIEW/);
  assert.match(preview, /startxref\n\d+\n%%EOF/);
});
