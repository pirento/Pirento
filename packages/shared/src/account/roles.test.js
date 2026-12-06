// Staff roles: every area names only real roles, superadmins work everywhere, and the auditor only reads.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ACCESS, HANDS_OUT_WORK, NO_TEAM_NOTICES, READ_ONLY_ROLES, SEES_ALL_WORK, STAFF, STAFF_ROLES} from './roles.js';
import {canUse, isStaff, requireRole} from '../server/auth.js';

test('every area lists only known staff roles, superadmin always among them', () => {
  for (const [area, roles] of Object.entries(ACCESS)) {
    assert.ok(roles.includes('superadmin'), area);
    for (const r of roles) assert.ok(STAFF.includes(r), `${area}: ${r}`);
  }
  for (const r of [...READ_ONLY_ROLES, ...NO_TEAM_NOTICES, ...SEES_ALL_WORK, ...HANDS_OUT_WORK])
    assert.ok(STAFF.includes(r), r);
});

test('each role has a label and a line, and works at least one area', () => {
  assert.equal(new Set(STAFF).size, STAFF.length);
  for (const r of STAFF_ROLES) {
    assert.ok(r.label && r.about.length <= 90, r.id);
    assert.ok(
      Object.values(ACCESS).some((roles) => roles.includes(r.id)),
      r.id,
    );
  }
});

test('the auditor reads money and the audit trail but never orders, accounts or settings', () => {
  for (const area of ['payments', 'partners', 'audit']) assert.ok(ACCESS[area].includes('auditor'), area);
  for (const area of ['orders', 'users', 'catalog', 'accounts', 'pricing', 'notices'])
    assert.ok(!ACCESS[area].includes('auditor'), area);
});

const run = (mw, req) => {
  let out;
  mw(req, {}, (err) => (out = err ?? 'ok'));
  return out;
};

test('requireRole, canUse and isStaff let a read-only role read but not change', () => {
  const guard = requireRole(...ACCESS.payments);
  const auditor = (method) => ({method, user: {role: 'auditor'}});
  assert.equal(run(guard, auditor('GET')), 'ok');
  assert.equal(run(guard, auditor('POST')).code, 'READ_ONLY');
  assert.equal(run(guard, {method: 'POST', user: {role: 'finance'}}), 'ok');
  assert.equal(run(guard, {method: 'GET', user: {role: 'warehouse'}}).code, 'FORBIDDEN');
  assert.equal(canUse(auditor('GET'), 'payments'), true);
  assert.equal(canUse(auditor('PATCH'), 'payments'), false);
  assert.equal(isStaff(auditor('DELETE')), false);
  assert.equal(isStaff(auditor('GET')), true);
});
