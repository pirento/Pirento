// The staff search box (numbers, text, escaping, empty) and createWithin's limit.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWithin, searchFilter} from './db.js';

test('a number or #number finds the record number', () => {
  assert.deepEqual(searchFilter(' #100031 ', 'orderNo', ['email']), {orderNo: 100031});
});

test('text matches every field, escaped', () => {
  const f = searchFilter('a.b(', 'orderNo', ['email', 'serviceName']);
  assert.equal(f.$or.length, 2);
  assert.equal(f.$or[0].email.$regex, 'a\\.b\\(');
  assert.ok(!new RegExp(f.$or[0].email.$regex).test('axb'));
});

test('empty is no filter', () => {
  assert.equal(searchFilter('  ', 'orderNo', ['email']), null);
  assert.equal(searchFilter(undefined, 'orderNo', ['email']), null);
});

test('createWithin keeps a row under the limit and takes back one over it, even when two land at once', async () => {
  const rows = [];
  const Model = {
    create: async (doc) => (rows.push({...doc, _id: rows.length + 1}), rows.at(-1)),
    countDocuments: async () => rows.length,
    deleteOne: async ({_id}) =>
      rows.splice(
        rows.findIndex((r) => r._id === _id),
        1,
      ),
  };
  assert.ok(await createWithin(Model, {}, 2, {n: 1}));
  // Two at once: both are saved before either counts, so both see 3 and both go back.
  const both = await Promise.all([createWithin(Model, {}, 2, {n: 2}), createWithin(Model, {}, 2, {n: 3})]);
  assert.deepEqual(both, [null, null]);
  assert.equal(rows.length, 1);
  assert.ok(await createWithin(Model, {}, 2, {n: 4}));
  assert.equal(await createWithin(Model, {}, 2, {n: 5}), null);
  assert.equal(rows.length, 2);
});
