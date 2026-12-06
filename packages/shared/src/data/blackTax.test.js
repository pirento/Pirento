// Income tax worked by hand against the Finance Act 2025 slabs, checked by the computation in both regimes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {incomeTax} from './blackTax.js';

const L = 100_000 * 100; // one lakh in paise
const tax = (input, regime) => incomeTax(input)[regime].tax / 100;

test('new regime: no tax up to ₹12 lakh after the standard deduction, marginal relief just above', () => {
  assert.equal(tax({salary: 12.75 * L}, 'new'), 0);
  // ₹12.25 lakh: slab tax ₹63,750, limited to the ₹25,000 above ₹12 lakh, plus 4% cess.
  assert.equal(tax({salary: 13 * L}, 'new'), 26_000);
});

test('old regime with 80C against the new regime', () => {
  const r = incomeTax({salary: 10 * L, c80C: 1.5 * L});
  assert.equal(r.old.tax / 100, 75_400); // ₹8 lakh: 12,500 + 60,000, plus cess
  assert.equal(r.new.tax / 100, 0); // ₹9.25 lakh, within the rebate
  assert.equal(r.better, 'new');
  assert.equal(r.form, 'ITR-1');
});

test('surcharge and its marginal relief', () => {
  assert.equal(tax({business: 60 * L}, 'new'), 1_578_720); // 13.8 lakh + 10% + 4%
  // ₹50.1 lakh: tax with surcharge kept to the tax at ₹50 lakh plus ₹10,000.
  assert.equal(tax({business: 50.1 * L}, 'new'), 1_133_600);
});

test('unused basic exemption against 111A gains; tax paid gives a refund', () => {
  assert.equal(tax({stcg111A: 3 * L}, 'new'), 0);
  const r = incomeTax({salary: 12.75 * L, tds: 5_000 * 100});
  assert.equal(r.new.balance / 100, -5_000);
});

test('the form that fits', () => {
  assert.equal(incomeTax({business: 10 * L, presumptive: true}).form, 'ITR-4');
  assert.equal(incomeTax({business: 10 * L}).form, 'ITR-3');
  assert.equal(incomeTax({salary: 10 * L, ltcg112A: 2 * L}).form, 'ITR-2');
});
