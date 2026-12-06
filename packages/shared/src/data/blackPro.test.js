// Professionals' details and client accounts are checked the same in the browser and the service.
import test from 'node:test';
import assert from 'node:assert/strict';
import {proClientProblem, maskPan, proProblem} from './blackPro.js';

test('a professional gives a registration in its own form', () => {
  const ca = {kind: 'ca', name: 'Asha Verma', regNo: '512345', pan: 'ABCPV1234K'};
  assert.equal(proProblem(ca), null);
  assert.match(proProblem({...ca, regNo: '12'}), /ICAI/);
  const adv = {kind: 'advocate', name: 'R Singh', regNo: 'UP/1234/2015', pan: 'ABCPS1234K'};
  assert.match(proProblem(adv), /Bar Council/);
  assert.equal(proProblem({...adv, council: 'Bar Council of Uttar Pradesh'}), null);
  assert.match(proProblem({...ca, pan: 'ABC'}), /PAN/);
});

test('a client account: the GSTIN must hold the PAN', () => {
  assert.equal(proClientProblem({name: 'Sharma Traders', pan: 'ABCPS1234K', gstin: '09ABCPS1234K1Z5'}), null);
  assert.match(proClientProblem({name: 'X', pan: 'ABCPS1234K', gstin: '09ABCPT1234K1Z5'}), /does not hold/);
  assert.match(proClientProblem({name: ''}), /name/);
  assert.equal(maskPan('ABCPS1234K'), 'ABXXXXX34K');
});

test('a client card: the PAN fits the kind of client, services from the list', () => {
  const c = {name: 'Sharma Traders', type: 'proprietor', pan: 'ABCPS1234K', services: ['gst', 'books']};
  assert.equal(proClientProblem(c), null);
  assert.match(proClientProblem({...c, type: 'company'}), /company/);
  assert.equal(proClientProblem({...c, type: 'company', pan: 'ABCCS1234K'}), null);
  assert.equal(proClientProblem({...c, type: 'aop', pan: 'ABCBS1234K'}), null);
  assert.match(proClientProblem({...c, services: ['tea']}), /services/);
  assert.match(proClientProblem({...c, born: '1/2/1990'}), /YYYY/);
});
