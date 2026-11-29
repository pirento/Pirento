// Tests for capital.js: the score, stages, limit, risk for one amount, fee and masks.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CAPITAL_DEFAULTS, creditScore, feeOf, maskMobile, maskName, merchantProblems, safeFor} from './capital.js';

const now = new Date('2026-11-01T00:00:00Z');
const live = {status: 'approved', kycDone: true, issuedAt: '2025-11-01'};

test('no issued Bharat ID means no credit', () => {
  assert.deepEqual(
    [creditScore({id: {status: 'draft'}}, CAPITAL_DEFAULTS, now)].map((p) => [p.stage, p.limit]),
    [[5, 0]],
  );
  assert.equal(
    creditScore({id: {status: 'suspended'}}, CAPITAL_DEFAULTS, now).factors[0].text,
    'Bharat ID is suspended',
  );
});

test('history moves the score and the limit; a default forces stage 5', () => {
  const fresh = creditScore({id: live}, CAPITAL_DEFAULTS, now);
  const good = creditScore(
    {id: live, wallet: {since: '2025-01-01', in90: 5_000_000}, history: {onTime: 8}},
    CAPITAL_DEFAULTS,
    now,
  );
  assert.ok(good.score > fresh.score);
  assert.ok(good.stage <= fresh.stage);
  assert.ok(good.limit > fresh.limit);
  assert.ok(good.limit <= CAPITAL_DEFAULTS.maxLimit);
  const bad = creditScore({id: live, history: {onTime: 8, defaults: 1}}, CAPITAL_DEFAULTS, now);
  assert.deepEqual([bad.stage, bad.limit], [5, 0]);
});

test('late bills lower the score', () => {
  const a = creditScore({id: live, history: {onTime: 3}}, CAPITAL_DEFAULTS, now);
  const b = creditScore({id: live, history: {onTime: 3, late: 3}}, CAPITAL_DEFAULTS, now);
  assert.ok(b.score < a.score);
});

test('safeFor raises the stage as more of what is left is used', () => {
  const p = {stage: 2, limit: 100_000, used: 0};
  assert.deepEqual(safeFor(p, 30_000), {stage: 2, safeUpTo: 100_000, ok: true});
  assert.equal(safeFor(p, 60_000).stage, 3);
  assert.equal(safeFor(p, 100_000).stage, 4);
  assert.deepEqual(safeFor(p, 100_001), {stage: 5, safeUpTo: 100_000, ok: false});
  assert.equal(safeFor({stage: 1, limit: 50, used: 50}, 1).ok, false);
});

test('fee and masks', () => {
  assert.equal(feeOf(100_000), 1000);
  assert.equal(feeOf(10, {feeBps: 100, flatFee: 500}), 10);
  assert.equal(maskName('ravi  kumar'), 'R*** K***');
  assert.equal(maskMobile('+919988556861'), '+91 ••••• 56861');
});

test('a business gives full details; the GSTIN must hold its PAN and state', () => {
  const ok = {
    legalName: 'Gupta Traders',
    shopName: 'Gupta General Store',
    businessType: 'Proprietorship',
    category: 'Kirana',
    gstin: '09abcde1234f1z5',
    pan: 'ABCDE1234F',
    address: '4 Station Road, Charbagh',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226001',
    phone: '98765 43210',
    email: 'shop@example.com',
    contactName: 'Ramesh Gupta',
  };
  assert.deepEqual(merchantProblems(ok), {});
  assert.equal(merchantProblems({...ok, gstin: ''}).gstin, 'Required');
  assert.match(merchantProblems({...ok, pan: 'ZZZZZ9999Z'}).pan, /inside your GSTIN/);
  assert.match(merchantProblems({...ok, state: 'Delhi'}).state, /another state/);
  assert.ok(merchantProblems({...ok, website: 'http://x.com'}).website);
  assert.ok(merchantProblems({...ok, businessType: 'Gang'}).businessType);
});

test('a Basic Bharat ID is capped until the video KYC', () => {
  const rich = {wallet: {since: '2025-01-01', in90: 5_000_000}, history: {onTime: 8}};
  const full = creditScore({id: live, ...rich}, CAPITAL_DEFAULTS, now);
  const basic = creditScore({id: {...live, level: 'basic'}, ...rich}, CAPITAL_DEFAULTS, now);
  assert.ok(full.limit > CAPITAL_DEFAULTS.basicLimit);
  assert.equal(basic.limit, CAPITAL_DEFAULTS.basicLimit);
  assert.match(basic.factors.at(-1).text, /video KYC/);
});

test('advice names the next stage and what would help', () => {
  const p = creditScore({id: {...live, kycDone: false}}, CAPITAL_DEFAULTS, now);
  assert.equal(p.next.stage, p.stage - 1);
  assert.ok(p.next.points > 0);
  assert.ok(p.tips.some((t) => /video KYC/.test(t)) && p.tips.some((t) => /insurance/.test(t)));
  assert.match(creditScore({id: live, history: {defaults: 1}}, CAPITAL_DEFAULTS, now).tips[0], /unpaid bill/);
  assert.equal(creditScore({id: {status: 'draft'}}, CAPITAL_DEFAULTS, now).tips[0], 'Get your Bharat ID');
});
