// Tests for pdf.js: wrapping and a well-formed file.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {linesPdf, wrap} from './pdf.js';

test('long lines wrap at spaces; the PDF starts and ends right', () => {
  assert.deepEqual(wrap('aa bb cc', 5), ['aa bb', 'cc']);
  const pdf = linesPdf(['TITLE', 'Rent of ₹5000 for ‘the flat’', 'x '.repeat(100)]).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-1.4') && pdf.trimEnd().endsWith('%%EOF'));
  assert.ok(pdf.includes('Rs 5000') && pdf.includes("'the flat'"));
});
