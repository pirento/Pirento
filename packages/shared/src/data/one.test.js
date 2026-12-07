// Tests for one.js: rates per line, Capital left out, sale lines, levels, TDS and the PAN check.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {levelOf, oneCertNo, oneLink, panProblem, parseOneCert, rateOf, saleKeyOf, shareOf, tdsOf} from './one.js';

test('a line takes its own rate, else the plan default, never Capital', () => {
  const plan = {commissionPct: 10, rates: {ai: 20, legal: 0}};
  assert.equal(rateOf(plan, 'ai'), 20);
  assert.equal(rateOf(plan, 'legal'), 0);
  assert.equal(rateOf(plan, 'vault'), 10);
  assert.equal(rateOf(plan, 'capital'), 0);
  assert.equal(rateOf(plan, 'nothing'), 0);
  assert.equal(rateOf(null, 'ai'), 0);
});

test('wallet sales map to their line; Capital fees earn nothing', () => {
  assert.equal(saleKeyOf('ai-plan-u1-p1-2026-12-05'), 'ai');
  assert.equal(saleKeyOf('legal-diy-abc'), 'legal-diy');
  assert.equal(saleKeyOf('bid-u1-2026-11'), 'bharat-id');
  assert.equal(saleKeyOf('capital-fee-x'), null);
  assert.equal(saleKeyOf('topup-x'), null);
});

test('the highest level passed wins', () => {
  const levels = [
    {name: 'Silver', minSales: 1000, bonusPct: 1},
    {name: 'Gold', minSales: 5000, bonusPct: 2},
  ];
  assert.equal(levelOf(levels, 500), null);
  assert.equal(levelOf(levels, 1000).name, 'Silver');
  assert.equal(levelOf(levels, 9000).name, 'Gold');
});

test('TDS only when on, higher without a PAN', () => {
  assert.equal(tdsOf(10000, {on: false, pct: 2, noPanPct: 20}, true), 0);
  assert.equal(tdsOf(10000, {on: true, pct: 2, noPanPct: 20}, true), 200);
  assert.equal(tdsOf(10000, {on: true, pct: 2, noPanPct: 20}, false), 2000);
  assert.equal(shareOf(999, 10), 99);
});

test('PAN shape and links', () => {
  assert.equal(panProblem('ABCDE1234F'), '');
  assert.notEqual(panProblem('abcde1234f'), '');
  assert.equal(oneLink('https://x', '/ai', 'P1A2B3C'), 'https://x/ai?ref=P1A2B3C');
  assert.equal(oneLink('https://x', '/a?b=1', 'P1'), 'https://x/a?b=1&ref=P1');
});

test('a member certificate number goes to its code and back', () => {
  assert.equal(oneCertNo('P1A2B3C'), 'PO-1A2B3C');
  assert.equal(parseOneCert('po-1a2b3c'), 'P1A2B3C');
  assert.equal(parseOneCert(' PO1A2B3C '), 'P1A2B3C');
  assert.equal(parseOneCert('PG-100021'), null);
  assert.equal(parseOneCert('PO-1A2B3'), null);
});
