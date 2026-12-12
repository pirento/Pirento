// The request id is taken from a valid header, made otherwise, echoed, and readable anywhere inside the request.
import assert from 'node:assert/strict';
import test from 'node:test';
import {requestId, traceRequests} from './trace.js';

const run = (header) =>
  new Promise((done) => {
    const req = {headers: header ? {'x-request-id': header} : {}};
    const sent = {};
    traceRequests(req, {setHeader: (k, v) => (sent[k] = v)}, async () => {
      await new Promise((r) => setTimeout(r, 1)); // the id survives an await
      done({req, sent, inside: requestId()});
    });
  });

test('keeps a valid id from the caller', async () => {
  const {req, sent, inside} = await run('abc12345-xyz');
  assert.equal(req.id, 'abc12345-xyz');
  assert.equal(sent['x-request-id'], 'abc12345-xyz');
  assert.equal(inside, 'abc12345-xyz');
});

test('makes a new id when the header is missing or unsafe', async () => {
  for (const h of [undefined, 'short', 'bad id with spaces <script>']) {
    const {req, inside} = await run(h);
    assert.match(req.id, /^[0-9a-f-]{36}$/);
    assert.equal(inside, req.id);
    assert.equal(req.headers['x-request-id'], req.id);
  }
  assert.equal(requestId(), undefined); // outside a request
});
