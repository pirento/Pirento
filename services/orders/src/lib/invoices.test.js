// Checks how an invoice is worked out: tax or plain, CGST + SGST within Uttar Pradesh, IGST across states, and the
// place of supply for goods and for services.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildInvoice} from './invoices.js';

const settings = {
  address: 'Registered office, Lucknow',
  prefix: 'PIR',
  products: {legal: {code: '998213', rate: 18}, giftox: {code: '9803', rate: 12}},
};
const order = (o) => ({
  _id: 'o1',
  orderNo: 100001,
  userId: 'u1',
  email: 'a@example.com',
  serviceName: 'GST registration',
  amount: 118000,
  payment: {method: 'wallet'},
  intake: {},
  ...o,
});

test('a service in the seller state: CGST and SGST, from the price paid', () => {
  const inv = buildInvoice({order: order({product: 'legal', intake: {state: 'Uttar Pradesh'}}), settings});
  assert.equal(inv.kind, 'tax');
  assert.deepEqual(inv.amounts, {taxable: 100000, cgst: 9000, sgst: 9000, igst: 0, total: 118000});
  assert.equal(inv.placeOfSupply.state, 'Uttar Pradesh');
  assert.equal(inv.line.code, '998213');
  assert.equal(inv.line.codeType, 'SAC');
});

test("a service for a buyer in another state: IGST; billing details beat the form's state", () => {
  const inv = buildInvoice({
    order: order({product: 'legal', intake: {state: 'Uttar Pradesh'}}),
    settings,
    billing: {name: 'Acme Pvt Ltd', gstin: '27ABCDE1234F1Z5', state: 'Maharashtra'},
  });
  assert.equal(inv.placeOfSupply.state, 'Maharashtra');
  assert.equal(inv.amounts.igst, 18000);
  assert.equal(inv.buyer.gstin, '27ABCDE1234F1Z5');
  assert.equal(inv.buyer.name, 'Acme Pvt Ltd');
});

test('goods go where they are delivered, with an HSN code', () => {
  const inv = buildInvoice({
    order: order({product: 'giftox', amount: 112000, intake: {state: 'Delhi', recipientName: 'Ravi'}}),
    settings,
    billing: {state: 'Uttar Pradesh'},
  });
  assert.equal(inv.placeOfSupply.state, 'Delhi');
  assert.equal(inv.line.codeType, 'HSN');
  assert.equal(inv.shipTo.name, 'Ravi');
  assert.equal(inv.shipTo.state, 'Delhi');
  assert.deepEqual(inv.amounts, {taxable: 100000, cgst: 0, sgst: 0, igst: 12000, total: 112000});
});

test('without a code and rate, or without the seller address, the invoice is plain', () => {
  assert.equal(buildInvoice({order: order({product: 'green'}), settings}).kind, 'plain');
  const plain = buildInvoice({order: order({product: 'legal'}), settings: {...settings, address: ''}});
  assert.equal(plain.kind, 'plain');
  assert.deepEqual(plain.amounts, {taxable: 118000, cgst: 0, sgst: 0, igst: 0, total: 118000});
  // No state anywhere: the supply is in the seller's own state.
  assert.equal(buildInvoice({order: order({product: 'legal'}), settings}).placeOfSupply.code, '09');
});

test('a wallet sale is invoiced from its own settings row, with its ledger ref and no order', async () => {
  const {invoiceProducts, saleAsOrder} = await import('./invoices.js');
  const {walletSaleOf} = await import('@pirento/shared');
  const withAi = {...settings, products: {...settings.products, ai: {code: '998431', rate: 18}}};
  const row = {ref: 'ai-plan-u1-p1-2026-11-29', userId: 'u1', amount: 59000, note: 'Pirento AI · Plus plan'};
  const inv = buildInvoice({
    order: {...saleAsOrder(row, walletSaleOf(row.ref)), email: 'a@example.com'},
    settings: withAi,
    billing: {state: 'Uttar Pradesh'},
  });
  assert.equal(inv.kind, 'tax');
  assert.equal(inv.ref, row.ref);
  assert.equal(inv.orderId, undefined);
  assert.equal(inv.product, 'ai');
  assert.equal(inv.line.code, '998431');
  assert.equal(inv.line.description, 'Pirento AI · Plus plan');
  assert.equal(inv.amounts.total, 59000);
  // Carbon credits are not the tree sponsorship: their own row, plain until it is set.
  const credits = {ref: 'green-buy-t1', userId: 'u1', amount: 50000, note: 'Bought 1.00 carbon credits'};
  assert.equal(buildInvoice({order: saleAsOrder(credits, walletSaleOf(credits.ref)), settings: withAi}).kind, 'plain');
  const keys = invoiceProducts(withAi).map((p) => p.product);
  for (const k of ['legal', 'giftox', 'ai', 'intern', 'one', 'green-credits', 'bharat-id'])
    assert.ok(keys.includes(k), k);
  assert.equal(walletSaleOf('topup-order_1'), null); // money in is not a sale
});

test('a month of API calls is one invoice line', async () => {
  const {saleAsOrder} = await import('./invoices.js');
  const {WALLET_SALES} = await import('@pirento/shared');
  const monthly = WALLET_SALES.find((w) => w.monthly);
  const o = saleAsOrder({ref: 'bid-u1-2026-10', userId: 'u1', amount: 62000, note: '2026-10', calls: 124}, monthly);
  assert.equal(o.serviceName, 'Bharat ID for Business API calls, 124 calls (2026-10)');
  assert.equal(o.settingsKey, 'bharat-id');
});
