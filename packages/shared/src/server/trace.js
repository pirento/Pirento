// One id per request, carried from the gateway through every service call it makes, so the logs of one request
// can be found across services. The browser may send its own (x-request-id); otherwise the first hop makes one.
import {AsyncLocalStorage} from 'node:async_hooks';
import crypto from 'node:crypto';

const store = new AsyncLocalStorage();
const VALID = /^[A-Za-z0-9-]{8,64}$/;

/** The id of the request this code is running for, or undefined outside one (a timed job). */
export const requestId = () => store.getStore();

/** Express middleware: takes or makes the id, hands it on (the gateway's proxy forwards the header) and echoes it. */
export function traceRequests(req, res, next) {
  const given = req.headers['x-request-id'];
  const id = typeof given === 'string' && VALID.test(given) ? given : crypto.randomUUID();
  req.id = id;
  req.headers['x-request-id'] = id;
  res.setHeader('x-request-id', id);
  store.run(id, next);
}
