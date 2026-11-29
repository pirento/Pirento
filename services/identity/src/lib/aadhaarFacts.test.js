// Tests for aadhaarFacts.js: reading Digio's Aadhaar facts and matching them to the Bharat ID.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aadhaarFacts, mismatchOf, sameAadhaar, sameMobile} from './aadhaarFacts.js';

test('reads the masked Aadhaar and the linked mobile', () => {
  const raw = {actions: [{type: 'video', details: {aadhaar: {id_number: 'XXXXXXXX1234', mobile: 'XXXXXX3210'}}}]};
  assert.deepEqual(aadhaarFacts(raw), {aadhaarLast4: '1234', mobile: 'XXXXXX3210'});
  assert.deepEqual(aadhaarFacts({actions: [{type: 'video'}]}), {aadhaarLast4: null, mobile: null});
});

test('the mobile matches only where every shown digit matches', () => {
  assert.equal(sameMobile('XXXXXX3210', '+919876543210'), true);
  assert.equal(sameMobile('9876543210', '9876543210'), true);
  assert.equal(sameMobile('XXXXXX3219', '+919876543210'), false);
  assert.equal(sameMobile('XXXXXXXX10', '+919876543210'), null); // too little shown to tell
  assert.equal(sameMobile(null, '+919876543210'), null);
});

test('a mismatch is named; nothing said is not a mismatch', () => {
  const doc = {sections: {documents: {aadhaar: 'XXXX XXXX 1234'}, contact: {mobile: '+919876543210'}}};
  assert.equal(sameAadhaar('1234', 'XXXX XXXX 1234'), true);
  assert.match(mismatchOf({aadhaarLast4: '9999', mobile: null}, doc), /Aadhaar checked/);
  assert.match(mismatchOf({aadhaarLast4: '1234', mobile: 'XXXXXX0000'}, doc), /mobile on your Aadhaar/);
  assert.equal(mismatchOf({aadhaarLast4: null, mobile: null}, doc), '');
});
