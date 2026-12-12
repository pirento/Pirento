// Money under a crowd: fires many requests at once where money moves and checks it moved once, then times a burst of
// reads (p50/p95). Run against a test stack started as for `npm run e2e` (RATE_LIMIT_PER_MIN high), never production:
// `node scripts/load/race.mjs` (N=50 at once by default; API_URL, N and READS to change it). Exits 1 on any failure.
import crypto from 'node:crypto';

const B = process.env.API_URL ?? 'http://127.0.0.1:4000/api';
const N = Number(process.env.N ?? 50);
const READS = Number(process.env.READS ?? 1000);
let bad = 0;
const check = (name, cond, extra) => {
  console.log(cond ? 'ok  ' : 'FAIL', name, cond ? '' : JSON.stringify(extra ?? ''));
  if (!cond) bad++;
};
async function call(path, {method = 'GET', body, token} = {}) {
  const r = await fetch(B + path, {
    method,
    headers: {...(body && {'content-type': 'application/json'}), ...(token && {authorization: `Bearer ${token}`})},
    body: body && JSON.stringify(body),
  });
  return {status: r.status, ...(await r.json().catch(() => ({})))};
}
async function login(email) {
  const {data} = await call('/auth/otp/request', {method: 'POST', body: {email}});
  return (await call('/auth/otp/verify', {method: 'POST', body: {email, code: data.devCode, acceptTerms: true}})).data
    .token;
}
const many = (n, f) => Promise.all(Array.from({length: n}, (_, i) => f(i)));
const balance = async (token) => (await call('/wallet', {token})).data.balance;
const intake = {
  phone: '9876500000',
  applicantType: 'A new startup',
  state: 'Delhi',
  urgency: 'Standard timeline',
  existingSetup: 'None yet',
  turnover: 'Under ₹20 lakh',
};
const order = async (token) =>
  (await call('/orders', {method: 'POST', token, body: {serviceSlug: 'gst-registration', intake}})).data;

const user = await login(`race${Date.now()}@example.com`);
const boss = await login('boss@example.com');
const me = (await call('/auth/me', {token: user})).data;

// 1. One order paid N times at once: one debit.
{
  const o = await order(user);
  await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 1500}});
  const pays = await many(N, () => call(`/orders/${o._id}/pay/wallet`, {method: 'POST', token: user}));
  check(
    `${N} pays of one order: all answer paid`,
    pays.every((p) => p.data?.status === 'paid'),
    pays[0],
  );
  check('…and the wallet is debited once', (await balance(user)) === 150000 - o.amount, await balance(user));
}

// 2. N orders against a wallet that pays only 3: exactly 3 paid, never below zero.
{
  const start = await balance(user);
  const orders = await many(N, () => order(user));
  const price = orders[0].amount;
  const top = Math.ceil((3 * price - start) / 100) + 1; // rupees: enough for 3, not 4
  await call('/wallet/topup', {method: 'POST', token: user, body: {amount: top}});
  const pays = await many(N, (i) => call(`/orders/${orders[i]._id}/pay/wallet`, {method: 'POST', token: user}));
  const paid = pays.filter((p) => p.data?.status === 'paid').length;
  check(`${N} orders, money for 3: 3 paid`, paid === 3, {paid, codes: [...new Set(pays.map((p) => p.error?.code))]});
  const left = start + top * 100 - 3 * price;
  check('…and the balance is what is left', (await balance(user)) === left, {left, now: await balance(user)});
}

// 3. A staff adjustment sent N times with one key: one credit.
{
  const was = await balance(user);
  const body = {userId: me._id, type: 'credit', amount: 1, reason: 'Race check', key: crypto.randomUUID()};
  await many(N, () => call('/wallet/staff/adjust', {method: 'POST', token: boss, body}));
  check(`${N} adjustments with one key: one credit`, (await balance(user)) === was + 100, await balance(user));
}

// 4. A burst of public reads, N at a time.
{
  const paths = ['/catalog/settings', '/catalog/prices', '/learning/tracks', '/orders/green/impact'];
  const times = [];
  let errors = 0;
  for (let done = 0; done < READS; done += N)
    await many(Math.min(N, READS - done), async (i) => {
      const t = performance.now();
      const r = await fetch(B + paths[i % paths.length]).catch(() => null);
      times.push(performance.now() - t);
      if (r?.status !== 200) errors++;
    });
  times.sort((a, b) => a - b);
  const at = (p) => Math.round(times[Math.floor((times.length - 1) * p)]);
  console.log(`reads: ${READS}, ${N} at a time, p50 ${at(0.5)} ms, p95 ${at(0.95)} ms, errors ${errors}`);
  check('reads: no errors', errors === 0, errors);
}

console.log(bad ? `${bad} failed` : 'all held');
process.exit(bad ? 1 : 0);
