// End-to-end flows against a running stack: npm run dev with SUPERADMIN_EMAILS=boss@example.com SUPERADMIN_STAFF_ID=root.admin SUPERADMIN_PASSWORD=change-me-now-123 OTP_RESEND_SECONDS=0.
// Usage: npm run e2e
import {bankForSlug} from '@pirento/shared/exam';
import {SANDBOX_AUTH, TEST_BHARAT_IDS, verhoeffCheckDigit} from '@pirento/shared';
import crypto from 'node:crypto';
import {quizOf} from '../services/orders/src/lib/training.js';

const B = process.env.API_URL ?? 'http://127.0.0.1:4000/api';
let ok = 0,
  bad = 0;
const check = (name, cond, extra) => (cond ? ok++ : (bad++, console.log('FAIL', name, extra ?? '')));
async function call(path, {method = 'GET', body, token, headers = {}} = {}) {
  const r = await fetch(B + path, {
    method,
    headers: {
      ...(body ? {'content-type': 'application/json'} : {}),
      ...(token ? {authorization: `Bearer ${token}`} : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {status: r.status, ...(await r.json().catch(() => ({})))};
}
// The staff door has two steps: the password, then the code sent to the work email (shown off production).
async function staffIn(body) {
  const first = await call('/auth/staff/login', {method: 'POST', body});
  if (!first.data?.twoStep) return first;
  return call('/auth/staff/login/code', {method: 'POST', body: {ticket: first.data.ticket, code: first.data.devCode}});
}
async function login(email) {
  const {data} = await call('/auth/otp/request', {method: 'POST', body: {email}});
  // acceptTerms: a first email sign-in creates the account, which needs the terms accepted.
  return (await call('/auth/otp/verify', {method: 'POST', body: {email, code: data.devCode, acceptTerms: true}})).data
    .token;
}
const intake = {
  phone: '9876500000',
  applicantType: 'A new startup',
  state: 'Delhi',
  urgency: 'Standard timeline',
  existingSetup: 'None yet',
  turnover: 'Under ₹20 lakh',
};

const user = await login(`u${Date.now()}@example.com`);
const boss = await login('boss@example.com');
let vaultWrongUnlock, vaultUnlock; // taken in the Bharat ID block, before its PIN lockout test

check(
  'bad intake rejected',
  (
    await call('/orders', {
      method: 'POST',
      token: user,
      body: {serviceSlug: 'gst-registration', intake: {...intake, state: 'Mars'}},
    })
  ).status === 400,
);
check(
  'unpriced service rejected',
  (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'hsn-code-finder-xyz', intake}})).status ===
    400,
);
const o = (
  await call('/orders', {
    method: 'POST',
    token: user,
    body: {serviceSlug: 'gst-registration', intake: {...intake, evil: 'x'}},
  })
).data;
check('order priced by server', o?.amount === 99900 && o.status === 'pending_payment', o);
check(
  'insufficient wallet',
  (await call(`/orders/${o._id}/pay/wallet`, {method: 'POST', token: user})).error?.code === 'INSUFFICIENT_BALANCE',
);
await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 1500}});

// five parallel pays: exactly one debit
const pays = await Promise.all(
  [1, 2, 3, 4, 5].map(() => call(`/orders/${o._id}/pay/wallet`, {method: 'POST', token: user})),
);
check(
  'parallel pays are idempotent',
  pays.every((p) => p.status === 200 && p.data.status === 'paid'),
  pays.map((p) => p.status),
);
let w = (await call('/wallet', {token: user})).data;
check('balance debited once', w.balance === 150000 - 99900, w.balance);

check('customer cannot see staff queue', (await call('/orders/staff/queue', {token: user})).status === 403);
check(
  'other user cannot read order',
  (await call(`/orders/${o._id}`, {token: await login(`x${Date.now()}@example.com`)})).status === 404,
);
check(
  'internal blocked at gateway',
  (await call('/wallet/internal/credit', {method: 'POST', body: {userId: 'x', amount: 1, ref: 'r', note: ''}}))
    .status === 404,
);
check('internal blocked (case)', (await call('/wallet/INTERNAL/credit', {method: 'POST', body: {}})).status === 404);
check(
  'notices cannot be sent from outside',
  (
    await call('/auth/internal/notify', {
      method: 'POST',
      body: {userId: 'x', brand: 'b', label: 'l', big: 'b', note: 'n'},
    })
  ).status === 404,
);
// Card/UPI is on only when the stack has Razorpay keys (a local stand-in in tests: RAZORPAY_URL, RAZORPAY_KEY_SECRET).
const RZP = process.env.RAZORPAY_KEY_SECRET;
if (!RZP) {
  check('razorpay off', (await call(`/orders/${o._id}/pay/razorpay`, {method: 'POST', token: user})).status === 503);
  check(
    'card top-up off',
    (await call('/wallet/topup/razorpay', {method: 'POST', token: user, body: {amount: 100}})).status === 503,
  );
}
check('top-up options', (await call('/wallet/topup/config', {token: user})).data?.testTopup === true);
check(
  'webhook bad signature',
  (
    await call('/orders/payments/razorpay/webhook', {
      method: 'POST',
      body: {event: 'x'},
      headers: {'x-razorpay-signature': 'nope'},
    })
  ).status === 400,
);

check(
  'bad transition',
  (await call(`/orders/staff/${o._id}`, {method: 'PATCH', token: boss, body: {status: 'completed', note: ''}}))
    .status === 409,
);
check(
  'start work',
  (
    await call(`/orders/staff/${o._id}`, {
      method: 'PATCH',
      token: boss,
      body: {status: 'in_progress', note: 'Documents received'},
    })
  ).data?.status === 'in_progress',
);
const done = (
  await call(`/orders/staff/${o._id}`, {method: 'PATCH', token: boss, body: {status: 'completed', note: 'Filed'}})
).data;
check('completed with LGL code', /^LGL-[0-9A-F]{8}$/.test(done?.code ?? ''), done?.code);
const v = await call(`/orders/verify/${done.code.toLowerCase()}`);
check(
  'public verify, no customer data',
  v.data?.serviceName === 'GST Registration' && !JSON.stringify(v).includes('9876500000'),
  v,
);
check('unknown code 404', (await call('/orders/verify/BLK-00000000')).status === 404);

// black order: pay, cancel → refund once
const b = (
  await call('/orders', {
    method: 'POST',
    token: user,
    body: {
      serviceSlug: 'black-gst',
      intake: {phone: '9876500000', practice: 'Business owner', whoFor: 'Just me', timeline: 'As soon as possible'},
    },
  })
).data;
check('black order', b?.amount === 59900, b);
await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 599}});
await call(`/orders/${b._id}/pay/wallet`, {method: 'POST', token: user});
const c = (
  await call(`/orders/staff/${b._id}`, {method: 'PATCH', token: boss, body: {status: 'cancelled', note: 'Duplicate'}})
).data;
check('cancel refunds', c?.payment?.refunded === true, c);
await call(`/orders/staff/${b._id}`, {method: 'PATCH', token: boss, body: {status: 'cancelled', note: ''}});
w = (await call('/wallet', {token: user})).data;
check('refund applied once', w.balance === 150000 - 99900 + 59900, w.balance);
check(
  'customer cancel of paid blocked',
  (await call(`/orders/${o._id}/cancel`, {method: 'POST', token: user})).status === 409,
);
const list = (await call('/orders', {token: user})).data;
check('my orders listed', list.length === 2);

// ── Green: quantity ─────────────────────────────────────────────────────
const g = await call('/orders', {
  method: 'POST',
  token: user,
  body: {
    serviceSlug: 'green-aravalli-ridge',
    quantity: 10,
    intake: {phone: '9876500000', scale: 'A few trees (personal)', whoFor: 'Just me', timeline: 'As soon as possible'},
  },
});
check('green priced per tree', g.data?.amount === 99000 && g.data.quantity === 10, g);

// The planting record: only on paid work, checked like checkout answers, and the customer sees it.
const plant = (id, details) => call(`/orders/staff/${id}/fulfilment`, {method: 'PATCH', token: boss, body: {details}});
const planted = {site: 'Kishangarh, Ajmer', plantedOn: '2025-11-20', lat: '26.5916', lng: '74.8543'};
check('no planting record before payment', (await plant(g.data?._id, planted)).status === 409);
await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 990}});
await call(`/orders/${g.data?._id}/pay/wallet`, {method: 'POST', token: user});
check(
  'a bad planting date is refused',
  (await plant(g.data?._id, {...planted, plantedOn: '20-11-2026'})).status === 400,
);
check('legal work has no delivery record', (await plant(o._id, planted)).status === 400);
check(
  'customers cannot write the record',
  (await call(`/orders/staff/${g.data?._id}/fulfilment`, {method: 'PATCH', token: user, body: {details: planted}}))
    .status === 403,
);
await plant(g.data?._id, planted);
const seen = (await call(`/orders/${g.data?._id}`, {token: user})).data;
check(
  'the customer sees where the trees went in',
  seen?.fulfilment?.site === planted.site &&
    seen.fulfilment.lat === planted.lat &&
    seen.fulfilment.by === 'boss@example.com',
  seen?.fulfilment,
);
// Green's record: counted from paid orders, public without people or money, the team's with money.
const impact = (await call('/orders/green/impact')).data;
check(
  'green record counts the planted trees',
  impact?.trees >= 10 && impact.planted >= 10 && impact.recent.some((r) => r.site === planted.site),
  impact,
);
check('public green record shows no money or people', !JSON.stringify(impact).match(/raised|userId|email|orderNo/));
const greenStaff = (await call('/orders/staff/green', {token: boss})).data;
check(
  'team sees green totals by drive',
  greenStaff?.totals.raised >= 99000 && greenStaff.drives.some((d) => d.slug === 'green-aravalli-ridge'),
  greenStaff,
);
check('customers cannot read the team green view', (await call('/orders/staff/green', {token: user})).status === 403);

// ── Green: carbon market ────────────────────────────────────────────────
const trade = (side, units, token = user) => call('/green/trade', {method: 'POST', token, body: {side, units}});
const mkt = (body, token = boss) => call('/green/staff/market', {method: 'PUT', token, body});
check('market starts closed and unpriced', (await call('/green/market')).data?.open === false);
check('closed market refuses a buy', (await trade('buy', 100)).status === 409);
check('customers cannot set the price', (await mkt({price: 100}, user)).status === 403);
await mkt({price: 124550, open: true});
const market0 = (await call('/green/market')).data;
check(
  'team opens and prices the market',
  market0?.open && market0.price === 124550 && market0.history.length >= 1,
  market0,
);
{
  // A superadmin's kill switch stops trading at once and starts it again; nobody else may flip it.
  const flip = (stopped, token = boss) => call('/catalog/staff/switches', {method: 'PUT', token, body: {stopped}});
  check('customers cannot flip a kill switch', (await flip(['green-trading'], user)).status === 403);
  await flip(['green-trading']);
  check(
    'a stopped market reads closed and refuses a buy',
    (await call('/green/market')).data?.open === false && (await trade('buy', 100)).status === 409,
  );
  await flip([]);
  check('switched back on, it opens again', (await call('/green/market')).data?.open === true);
  const sys = (await call('/system', {token: boss})).data;
  check(
    'admin → System shows every service up, with its timed jobs',
    sys?.services?.length === 12 &&
      sys.services.every((x) => x.ok && Array.isArray(x.jobs)) &&
      sys.services.some((x) => x.jobs.length > 0),
    sys?.services?.map((x) => [x.name, x.ok, x.jobs?.length]),
  );
  check('System is for superadmins only', (await call('/system', {token: user})).status === 403);
}
await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 2000}});
const greenWallet0 = (await call('/wallet', {token: user})).data.balance;
const greenBought = await trade('buy', 150);
const afterBuy = (await call('/wallet', {token: user})).data.balance;
check('buy debits the wallet, rounded up', greenBought.status === 201 && greenWallet0 - afterBuy === 186825, [
  greenBought,
  greenWallet0,
  afterBuy,
]);
check('a buy past the balance is refused', (await trade('buy', 1_000_000)).status === 400);
check('cannot sell more than held', (await trade('sell', 200)).status === 400);
const greenSold = await trade('sell', 50);
const afterSell = (await call('/wallet', {token: user})).data.balance;
check(
  'sell pays the wallet, rounded down',
  greenSold.data?.status === 'done' && afterSell - afterBuy === 62275,
  greenSold,
);
let greenMine = (await call('/green/me', {token: user})).data;
check('holding and cost basis follow the trades', greenMine?.units === 100 && greenMine.cost === 124550, greenMine);
check(
  'no credits grow before a rate is set',
  greenMine?.trees.some((t) => t.orderId === g.data?._id && t.growingUnits === 0),
  greenMine?.trees,
);
check(
  'customers cannot set growth rates',
  (await call('/green/staff/rates', {method: 'PUT', token: user, body: {slug: 'green-aravalli-ridge', rate: 1}}))
    .status === 403,
);
await call('/green/staff/rates', {method: 'PUT', token: boss, body: {slug: 'green-aravalli-ridge', rate: 0.025}});
const claimed = await call(`/green/claims/${g.data?._id}`, {method: 'POST', token: user});
check('planted trees grow credits that can be claimed', claimed.status === 201 && claimed.data.units >= 25, claimed);
check(
  'a claim cannot be taken twice',
  (await call(`/green/claims/${g.data?._id}`, {method: 'POST', token: user})).status === 400,
);
check(
  "another person's trees cannot be claimed",
  (await call(`/green/claims/${g.data?._id}`, {method: 'POST', token: boss})).status === 404,
);
greenMine = (await call('/green/me', {token: user})).data;
check(
  'claimed credits join the holding at no cost',
  greenMine?.units === 100 + claimed.data?.units && greenMine.cost === 124550,
  greenMine,
);
const staffMarket = (await call('/green/staff/market', {token: boss})).data;
check(
  'team sees holders and volumes',
  staffMarket?.holders >= 1 && staffMarket.volume.buy?.amount >= 186825,
  staffMarket,
);
await mkt({open: false});
check('closing the market stops sells', (await trade('sell', 10)).status === 409);

// Donating trees: ₹500 a tree, planted like any sponsorship, but they grow no credits for the giver.
const donation = await call('/orders', {
  method: 'POST',
  token: user,
  body: {
    serviceSlug: 'green-donate',
    quantity: 2,
    intake: {phone: '9876500000', scale: 'A few trees (personal)', whoFor: 'Just me', timeline: 'As soon as possible'},
  },
});
check('a donation is ₹500 a tree', donation.data?.amount === 100000, donation);
await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 1000}});
await call(`/orders/${donation.data?._id}/pay/wallet`, {method: 'POST', token: user});
await plant(donation.data?._id, planted);
check(
  'donated trees grow no credits',
  !(await call('/green/me', {token: user})).data?.trees.some((t) => t.orderId === donation.data?._id),
);

// Certificates: anyone checks one by its number or its order number; they show the trees, never the person.
const cert = (ref) => call(`/orders/green/certificates/${ref}`);
const pf = await cert(`PF-${donation.data?.orderNo}`);
check(
  'a donation certificate verifies',
  pf.data?.donation === true &&
    pf.data.valid &&
    pf.data.trees === 2 &&
    pf.data.number === `PF-${donation.data?.orderNo}`,
  pf,
);
check('a certificate shows no person or money', !JSON.stringify(pf.data).match(/email|userId|amount/));
check('a PG- number never finds a donation', (await cert(`PG-${donation.data?.orderNo}`)).status === 404);
const byOrder = await cert(String(g.data?.orderNo));
check(
  'an investment certificate verifies by order number',
  byOrder.data?.donation === false && byOrder.data.number === `PG-${g.data?.orderNo}` && byOrder.data.trees === 10,
  byOrder,
);
check('an unknown certificate is not found', (await cert('PG-999999')).status === 404);
check(
  'quantity capped',
  (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', quantity: 2, intake}}))
    .status === 400,
);

// ── Bharat ID ───────────────────────────────────────────────────────────
const aadhaarNo = '23456789012' + verhoeffCheckDigit('23456789012');
const steps = {
  contact: {mobile: '9876500000'},
  personal: {fullName: 'Asha Verma', fatherName: 'Ravi Verma', dob: '1990-05-01', gender: 'Female'},
  documents: {pan: 'abcde1234f', aadhaar: aadhaarNo},
  address: {line: '12 MG Road', city: 'Delhi', state: 'Delhi', pincode: '110001'},
  work: {occupation: 'Salaried', income: '₹5–10 lakh'},
  bank: {bankName: 'SBI', account: '123456789012', ifsc: 'SBIN0001234'},
  nominee: {
    nomineeName: 'Ravi Verma',
    nomineeRelation: 'Father',
    nomineeMobile: '9876500001',
    emergencyName: 'Meena Verma',
    emergencyMobile: '9876500002',
  },
};
const put = (section, body, token = user) => call(`/identity/draft/${section}`, {method: 'PUT', token, body});
check('minor rejected', (await put('personal', {...steps.personal, dob: '2015-01-01'})).status === 400);
check('bad PAN rejected', (await put('documents', {...steps.documents, pan: 'ABC'})).status === 400);
check(
  'bad Aadhaar checksum rejected',
  (await put('documents', {...steps.documents, aadhaar: aadhaarNo.slice(0, 11) + ((Number(aadhaarNo[11]) + 1) % 10)}))
    .status === 400,
);
for (const [k, v] of Object.entries(steps).slice(0, 6)) await put(k, v);
check(
  'submit blocked until every step is done',
  (await call('/identity/submit', {method: 'POST', token: user, body: {consent: true}})).error?.code === 'INCOMPLETE',
);
const draft = (await put('nominee', steps.nominee)).data;
check(
  'only last 4 of Aadhaar and account stored',
  draft?.sections.documents.aadhaar === `XXXX XXXX ${aadhaarNo.slice(-4)}` &&
    draft.sections.bank.account === '••••9012' &&
    !JSON.stringify(draft).includes(aadhaarNo),
  draft,
);
// Verification runs on Digio; the stack points DIGIO_URL at scripts/providers-standin.mjs, which /__test drives.
const DIGIO = process.env.DIGIO_STANDIN ?? 'http://127.0.0.1:4090';
const digioTest = (path, body) =>
  fetch(DIGIO + path, {
    method: body ? 'POST' : 'GET',
    headers: {'content-type': 'application/json'},
    body: body && JSON.stringify(body),
  }).then((r) => r.json());
const WEBHOOK_SECRET = process.env.DIGIO_WEBHOOK_SECRET ?? 'test-digio-webhook';
const digioHook = (event, payload, secret = WEBHOOK_SECRET) => {
  const body = JSON.stringify({
    id: `WHN${Date.now()}`,
    created_at: Date.now(),
    event,
    entities: Object.keys(payload),
    payload,
  });
  return fetch(B + '/identity/digio/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-digio-checksum': crypto.createHmac('sha256', secret).update(body).digest('hex'),
    },
    body,
  });
};
check('Digio is on', (await call('/identity/digio/config')).data?.on === true);
check(
  'video KYC required before submit',
  /video KYC/i.test((await call('/identity/submit', {method: 'POST', token: user})).error?.message ?? ''),
);
check(
  'sign waits for the KYC',
  (await call('/identity/sign/start', {method: 'POST', token: user})).error?.code === 'KYC_FIRST',
);
const kyc1 = (await call('/identity/kyc/start', {method: 'POST', token: user})).data;
check(
  'Digio tokens never sent back with the application',
  !JSON.stringify(kyc1?.doc ?? {}).includes(kyc1?.token ?? 'x'),
);
check('KYC request made on Digio', /^KID/.test(kyc1?.kycId ?? '') && /^GWT/.test(kyc1.token ?? ''), kyc1);
check(
  'reopening resumes the same KYC request',
  (await call('/identity/kyc/start', {method: 'POST', token: user})).data?.kycId === kyc1.kycId,
);
check(
  'a forged webhook is refused',
  (await digioHook('KYC_REQUEST_APPROVED', {KYC_REQUEST: {id: kyc1.kycId, status: 'APPROVED'}}, 'wrong')).status ===
    400,
);
await digioTest(`/__test/kyc/${kyc1.kycId}`, {status: 'approval_pending'});
const afterKyc = (await call('/identity/kyc/refresh', {method: 'POST', token: user})).data;
check(
  'KYC result read from Digio',
  afterKyc?.digio?.kycStatus === 'approval_pending' && afterKyc.digio.kycActions[0]?.fileId,
  afterKyc?.digio,
);
check(
  'a signed webhook updates the KYC',
  (await digioHook('KYC_REQUEST_APPROVED', {KYC_REQUEST: {id: kyc1.kycId, status: 'APPROVED'}})).status === 200 &&
    (await call('/identity/me', {token: user})).data?.digio?.kycStatus === 'approved',
);
check('an unknown event still answers 200', (await digioHook('SOMETHING.NEW', {thing: {id: 'x'}})).status === 200);
check(
  'signature required before submit',
  /sign/i.test((await call('/identity/submit', {method: 'POST', token: user})).error?.message ?? ''),
);
const sign1 = (await call('/identity/sign/start', {method: 'POST', token: user})).data;
check('declaration sent for eSign', /^DID/.test(sign1?.docId ?? '') && sign1.token, sign1);
if (process.env.DIGIO_ESTAMP_TAG) {
  const stamp = (await digioTest(`/__test/doc/${sign1.docId}`)).estamp;
  check('e-stamp attached', stamp?.tags?.[process.env.DIGIO_ESTAMP_TAG] === 1, stamp);
}
check(
  'reopening resumes the same sign request',
  (await call('/identity/sign/start', {method: 'POST', token: user})).data?.docId === sign1.docId,
);
check(
  'not signed yet',
  (await call('/identity/sign/refresh', {method: 'POST', token: user})).data?.digio?.docStatus === 'requested',
);
await digioTest(`/__test/doc/${sign1.docId}`, {status: 'completed'});
check(
  'signature read from Digio',
  (await call('/identity/sign/refresh', {method: 'POST', token: user})).data?.digio?.docStatus === 'signed',
);
const decl = await fetch(B + '/identity/declaration', {headers: {authorization: `Bearer ${user}`}});
const declPdf = Buffer.from(await decl.arrayBuffer()).toString('latin1');
check(
  'signed declaration downloads, with the details and no full Aadhaar',
  decl.status === 200 && declPdf.startsWith('%PDF') && declPdf.includes('Asha Verma') && !declPdf.includes(aadhaarNo),
);
check(
  'a PIN is set while applying, before submit',
  /PIN/.test((await call('/identity/submit', {method: 'POST', token: user})).error?.message ?? ''),
);
check(
  'the PIN step',
  (await call('/identity/pin', {method: 'PUT', token: user, body: {pin: '482916'}})).data?.pinSet === true,
);
const app1 = (await call('/identity/submit', {method: 'POST', token: user})).data;
check('submitted', app1?.status === 'submitted' && app1.fullName === 'Asha Verma' && app1.consentAt, app1);
check('locked after submit', (await put('contact', steps.contact)).status === 409);
check(
  'KYC cannot restart after submit',
  (await call('/identity/kyc/start', {method: 'POST', token: user})).status === 409,
);
check(
  'reject needs reason',
  (await call(`/identity/staff/${app1._id}`, {method: 'PATCH', token: boss, body: {decision: 'reject'}})).status ===
    400,
);
const rej = (
  await call(`/identity/staff/${app1._id}`, {
    method: 'PATCH',
    token: boss,
    body: {decision: 'reject', reason: 'Name does not match PAN'},
  })
).data;
check(
  'rejected with reason, signature voided',
  rej?.status === 'rejected' && rej.reason === 'Name does not match PAN' && !rej.digio?.docId,
  rej,
);
check(
  'editable after rejection',
  (await put('personal', {...steps.personal, fullName: 'Asha Rani Verma'})).status === 200,
);
check(
  'resubmit needs a new signature',
  /sign/i.test((await call('/identity/submit', {method: 'POST', token: user})).error?.message ?? ''),
);
const sign2 = (await call('/identity/sign/start', {method: 'POST', token: user})).data;
check('a new declaration with the fixed name', sign2?.docId && sign2.docId !== sign1.docId, sign2);
await digioHook('DOC.SIGNED', {document: {id: sign2.docId, agreement_status: 'completed'}});
check(
  'a signed webhook records the signature',
  (await call('/identity/me', {token: user})).data?.digio?.docStatus === 'signed',
);
check(
  'editing a step voids the signature',
  !(await put('work', {...steps.work, occupation: 'Self-employed'})).data?.digio?.docId,
);
const sign3 = (await call('/identity/sign/start', {method: 'POST', token: user})).data;
await digioTest(`/__test/doc/${sign3.docId}`, {status: 'completed'});
await call('/identity/sign/refresh', {method: 'POST', token: user});
const again2 = (await call('/identity/submit', {method: 'POST', token: user})).data;
check(
  'resubmitted, reason cleared',
  again2?.status === 'submitted' && !again2.reason && again2.fullName === 'Asha Rani Verma',
  again2,
);
const media = await fetch(B + `/identity/staff/${app1._id}/media/${afterKyc.digio.kycActions[0].fileId}`, {
  headers: {authorization: `Bearer ${boss}`},
});
check('staff can open the KYC video from Digio', media.status === 200);
check(
  'only this application’s files',
  (await fetch(B + `/identity/staff/${app1._id}/media/FILEOTHER`, {headers: {authorization: `Bearer ${boss}`}}))
    .status === 404,
);
check(
  'customer cannot open KYC files',
  (
    await fetch(B + `/identity/staff/${app1._id}/media/${afterKyc.digio.kycActions[0].fileId}`, {
      headers: {authorization: `Bearer ${user}`},
    })
  ).status === 403,
);
check(
  'staff can read the signed declaration',
  (await fetch(B + `/identity/staff/${app1._id}/declaration`, {headers: {authorization: `Bearer ${boss}`}})).status ===
    200,
);
check(
  'vault waits for an issued Bharat ID',
  (await call('/vault/credentials', {token: user})).error?.code === 'NEEDS_BHARAT_ID',
);
check(
  'Pirento One waits for an issued Bharat ID',
  (await call('/orders/partner/join', {method: 'POST', token: user})).error?.code === 'NEEDS_BHARAT_ID',
);
const appr = (await call(`/identity/staff/${app1._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}}))
  .data;
check('approved with 10-digit ID', /^[1-9]\d{9}$/.test(appr?.bharatId ?? ''), appr);
check(
  'no double approve',
  (await call(`/identity/staff/${app1._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}})).status ===
    409,
);
const vid = (await call(`/identity/verify/${appr.bharatId}`)).data;
check('public verify masks name, hides PAN', vid?.name === 'Asha V.' && !JSON.stringify(vid).includes('ABCDE'), vid);
const qr = (await call('/identity/me/qr', {token: user})).data;
const qrRead = (await call('/identity/verify/qr', {method: 'POST', body: {token: qr?.token}})).data;
check(
  "the card's signed QR reads back, live, with the public name only",
  qrRead?.bharatId === appr.bharatId && qrRead.status === 'live' && qrRead.name === 'Asha V.',
  qrRead,
);
check(
  'a changed QR is refused',
  (await call('/identity/verify/qr', {method: 'POST', body: {token: `${qr?.token}x`}})).error?.code === 'BAD_QR',
);
check('the QR public key is published', (await call('/identity/qr-key')).data?.key?.crv === 'Ed25519');
check(
  'bad checksum 400',
  (await call(`/identity/verify/${appr.bharatId.slice(0, 9)}${(Number(appr.bharatId[9]) + 1) % 10}`)).status === 400,
);
check(
  'customer cannot decide',
  (await call(`/identity/staff/${app1._id}`, {method: 'PATCH', token: user, body: {decision: 'approve'}})).status ===
    403,
);

// ── Bharat ID for Business ──────────────────────────────────────────────
// A request from the public page → staff approve → an account by email → test keys and the sandbox →
// company details and the owner's own Bharat ID → live keys → a consent the holder allows, then revokes.
{
  const T = TEST_BHARAT_IDS;
  const bizReq = (over = {}) => ({
    company: 'Asha Bank',
    type: 'Bank',
    website: 'https://ashabank.example',
    contactName: 'Asha Rao',
    designation: 'Head of KYC',
    email: `biz${Date.now()}@example.com`,
    mobile: '9876500000',
    useCase: 'KYC for new savings accounts',
    volume: 'Under 1,000',
    acceptTerms: true,
    ...over,
  });
  const ask = (body) => call('/identity/business/requests', {method: 'POST', body});
  const api = (path, key, opts = {}) =>
    call(`/identity/v1${path}`, {...opts, headers: {authorization: `Bearer ${key}`}});
  const decide = (id, decision, reason = '') =>
    call(`/identity/staff/business/${id}`, {method: 'PATCH', token: boss, body: {decision, reason}});

  check('business request needs the terms', (await ask(bizReq({acceptTerms: false}))).status === 400);
  check('business request checks the website', (await ask(bizReq({website: 'ashabank'}))).status === 400);
  check('a bot filling the hidden field is not kept', (await ask(bizReq({website_confirm: 'x'}))).status === 201);
  const reqA = bizReq();
  check('business request received', (await ask(reqA)).status === 201);
  check('one open request per email', (await ask(reqA)).error?.code === 'ALREADY_ASKED');
  check(
    'customers cannot see business requests',
    (await call('/identity/staff/business', {token: user})).status === 403,
  );
  const queued = (await call('/identity/staff/business', {token: boss})).data?.find(
    (b) => b.request.email === reqA.email,
  );
  check('request in the staff queue', queued?.status === 'requested', queued);

  const approved = (await decide(queued._id, 'approve')).data;
  const allow = (id, methods, fields) =>
    call(`/identity/staff/business/${id}/access`, {method: 'PATCH', token: boss, body: {methods, fields}});
  check(
    'customers cannot set business access',
    (
      await call(`/identity/staff/business/${queued._id}/access`, {
        method: 'PATCH',
        token: user,
        body: {methods: [], fields: []},
      })
    ).status === 403,
  );
  check('expected methods cannot be allowed', (await allow(queued._id, ['iris'], [])).status === 400);
  check(
    'staff set what a business may do',
    (await allow(queued._id, ['pin_dob', 'otp'], ['name', 'pan'])).data?.fields.length === 2,
  );
  check('approve makes the account', approved?.status === 'test' && approved.userId && approved.devPassword, approved);
  check('approved once', (await decide(queued._id, 'approve')).status === 409);
  const bizLogin = (
    await call('/auth/password/login', {method: 'POST', body: {login: reqA.email, password: approved.devPassword}})
  ).data;
  check('business signs in with the emailed password', Boolean(bizLogin?.token));
  const biz = bizLogin.token;
  const meA = (await call('/identity/business/me', {token: biz})).data;
  check('business dashboard data', meA?.business.status === 'test' && meA.ownerIdIssued === false, meA);
  check(
    'no live keys before live access',
    (await call('/identity/business/me/keys', {method: 'POST', token: biz, body: {mode: 'live'}})).status === 403,
  );
  const testKey = (
    await call('/identity/business/me/keys', {method: 'POST', token: biz, body: {mode: 'test', label: 'CI'}})
  ).data;
  check('test key made, shown once', /^bid_test_/.test(testKey?.key ?? ''), testKey);
  check(
    'keys are never listed in full',
    !JSON.stringify((await call('/identity/business/me', {token: biz})).data).includes(testKey.key),
  );
  check('API needs a key', (await call(`/identity/v1/ids/${T.approves}`)).error?.code === 'NO_KEY');
  check('API refuses a wrong key', (await api(`/ids/${T.approves}`, 'bid_test_' + 'x'.repeat(32))).status === 401);
  const sandboxId = (await api(`/ids/${T.approves}`, testKey.key)).data;
  check(
    'sandbox verify',
    sandboxId?.issued === true && sandboxId.name === 'Asha T.' && sandboxId.mode === 'test',
    sandboxId,
  );
  check('sandbox knows only the test IDs', (await api(`/ids/${appr.bharatId}`, testKey.key)).status === 404);
  const bulk = (await api('/ids/bulk', testKey.key, {method: 'POST', body: {ids: [T.approves, '123']}})).data;
  check(
    'bulk verify answers each ID',
    bulk?.[0]?.issued === true && bulk[1]?.valid === false && bulk.length === 2,
    bulk,
  );
  const sc = (
    await api('/consents', testKey.key, {
      method: 'POST',
      body: {bharatId: T.approves, purpose: 'Open an account', fields: ['name', 'pan']},
    })
  ).data;
  check('sandbox consent approves', sc?.status === 'approved', sc);
  const scRead = (await api(`/consents/${sc.id}`, testKey.key)).data;
  check(
    'sandbox details, only the fields asked for',
    scRead?.details?.name === 'Asha Test' && scRead.details.pan && !('dob' in scRead.details),
    scRead,
  );
  check(
    'sandbox consent can decline',
    (
      await api('/consents', testKey.key, {
        method: 'POST',
        body: {bharatId: T.declines, purpose: 'Open an account', fields: ['name']},
      })
    ).data?.status === 'declined',
  );
  check(
    'a field our team did not allow is refused',
    (
      await api('/consents', testKey.key, {
        method: 'POST',
        body: {bharatId: T.approves, purpose: 'Open an account', fields: ['dob']},
      })
    ).error?.code === 'FIELD_NOT_ALLOWED',
  );
  check(
    'unknown consent fields refused',
    (
      await api('/consents', testKey.key, {
        method: 'POST',
        body: {bharatId: T.approves, purpose: 'x y z', fields: ['bank']},
      })
    ).status === 400,
  );
  check(
    'live needs company details',
    (await call('/identity/business/me/live', {method: 'POST', token: biz})).error?.code === 'INCOMPLETE',
  );
  const profile = {
    legalName: 'Asha Bank Limited',
    entity: 'Public limited company',
    registrationNo: 'U12345MH2020PLC123456',
    pan: 'AAACB1234C',
    line: '1 Main Road',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400001',
    signatoryName: 'Asha Rao',
    signatoryDesignation: 'Director',
  };
  check(
    'company PAN checked',
    (await call('/identity/business/me/profile', {method: 'PUT', token: biz, body: {...profile, pan: 'NOPE'}}))
      .status === 400,
  );
  await call('/identity/business/me/profile', {method: 'PUT', token: biz, body: profile});
  check(
    "live needs the owner's own Bharat ID",
    (await call('/identity/business/me/live', {method: 'POST', token: biz})).error?.code === 'NEEDS_BHARAT_ID',
  );
  await call(`/identity/business/me/keys/${testKey.id}`, {method: 'DELETE', token: biz});
  check('a revoked key stops working', (await api(`/ids/${T.approves}`, testKey.key)).status === 401);

  // Business B: its owner is `user`, whose Bharat ID is issued, so it can go live.
  const userEmail = (await call('/auth/me', {token: user})).data?.email;
  check(
    'request from an existing account',
    (await ask(bizReq({email: userEmail, company: 'Verma Institute', type: 'Coaching or training institute'})))
      .status === 201,
  );
  const reqB = (await call('/identity/staff/business', {token: boss})).data?.find((b) => b.request.email === userEmail);
  const appB = (await decide(reqB._id, 'approve')).data;
  check('an existing account is linked, no new password', appB?.status === 'test' && !appB.devPassword, appB);
  await allow(reqB._id, ['pin_dob', 'otp'], ['name', 'pan']);
  await call('/identity/business/me/profile', {
    method: 'PUT',
    token: user,
    body: {...profile, legalName: 'Verma Institute LLP', entity: 'LLP'},
  });
  check(
    'live requested',
    (await call('/identity/business/me/live', {method: 'POST', token: user})).data?.status === 'live_review',
  );
  check(
    'profile locked while in review',
    (await call('/identity/business/me/profile', {method: 'PUT', token: user, body: profile})).status === 409,
  );
  check('send back needs a reason', (await decide(reqB._id, 'sendBack')).status === 400);
  check('staff opens live', (await decide(reqB._id, 'live')).data?.status === 'live');
  const liveKey = (await call('/identity/business/me/keys', {method: 'POST', token: user, body: {mode: 'live'}})).data;
  check('live key made', /^bid_live_/.test(liveKey?.key ?? ''), liveKey);
  const realId = (await api(`/ids/${appr.bharatId}`, liveKey.key)).data;
  check('live verify', realId?.issued === true && realId.name === 'Asha V.' && realId.mode === 'live', realId);
  check('live does not answer for sandbox IDs', (await api(`/ids/${T.approves}`, liveKey.key)).status === 404);
  const lc = (
    await api('/consents', liveKey.key, {
      method: 'POST',
      body: {bharatId: appr.bharatId, purpose: 'Course admission', fields: ['name', 'pan'], reference: 'ADM-1'},
    })
  ).data;
  check('live consent waits for the holder', lc?.status === 'pending' && !lc.details, lc);
  const held = (await call('/identity/consents', {token: user})).data?.find((c) => c._id === lc.id);
  check('the holder sees the request', held?.businessName === 'Verma Institute LLP' && held.fields.length === 2, held);
  check(
    'the holder allows it',
    (await call(`/identity/consents/${lc.id}`, {method: 'POST', token: user, body: {decision: 'approve'}})).data
      ?.status === 'approved',
  );
  check(
    'decided once',
    (await call(`/identity/consents/${lc.id}`, {method: 'POST', token: user, body: {decision: 'approve'}})).status ===
      409,
  );
  const lcRead = (await api(`/consents/${lc.id}`, liveKey.key)).data;
  check(
    'live details: only what was allowed',
    lcRead?.details?.name === 'Asha Rani Verma' && lcRead.details.pan === 'ABCDE1234F' && !('dob' in lcRead.details),
    lcRead,
  );
  check('another business cannot read it', (await api(`/consents/${lc.id}`, testKey.key)).status === 401);
  await call(`/identity/consents/${lc.id}`, {method: 'POST', token: user, body: {decision: 'revoke'}});
  check('a revoke stops the details', !(await api(`/consents/${lc.id}`, liveKey.key)).data?.details);
  check('suspend needs a reason', (await decide(reqB._id, 'suspend')).status === 400);
  await decide(reqB._id, 'suspend', 'Checking unusual traffic');
  check(
    'a suspended business is refused',
    (await api(`/ids/${appr.bharatId}`, liveKey.key)).error?.code === 'NOT_ALLOWED',
  );
  check('restored to live', (await decide(reqB._id, 'restore')).data?.status === 'live');
  check('works again after restore', (await api(`/ids/${appr.bharatId}`, liveKey.key)).status === 200);

  // The holder's PIN, and signing in to Pirento with Bharat ID, PIN and date of birth.
  const DOB = '1990-05-01';
  check(
    'a weak PIN is refused',
    (await call('/identity/pin', {method: 'PUT', token: user, body: {pin: '123456'}})).status === 400,
  );
  check('the PIN set while applying is kept', (await call('/identity/me', {token: user})).data?.pinSet === true);
  check(
    'the PIN hash never leaves',
    !JSON.stringify((await call('/identity/me', {token: user})).data).includes('scrypt'),
  );
  check(
    'changing the PIN needs the current one',
    (await call('/identity/pin', {method: 'PUT', token: user, body: {pin: '582917'}})).status === 401,
  );
  check(
    'the PIN changes with the current one',
    (await call('/identity/pin', {method: 'PUT', token: user, body: {pin: '482916', currentPin: '482916'}})).status ===
      200,
  );
  const pinLogin = (pin, dob = DOB) =>
    call('/auth/otp/bharat-id/pin', {method: 'POST', body: {bharatId: appr.bharatId, pin, dob}});
  check('sign in with Bharat ID, PIN and date of birth', Boolean((await pinLogin('482916')).data?.token));
  check(
    'a wrong date of birth answers like a wrong PIN',
    (await pinLogin('482916', '1991-05-01')).error?.code === 'PIN_WRONG',
  );

  // Suspending an issued ID stops it everywhere; restoring brings it back with the same number.
  const hold = (body, token = boss) => call(`/identity/staff/${app1._id}/hold`, {method: 'PATCH', token, body});
  check('suspending needs a reason', (await hold({action: 'suspend'})).status === 400);
  check('a customer cannot suspend', (await hold({action: 'suspend', reason: 'x'}, user)).status === 403);
  check(
    'staff suspend an issued ID',
    (await hold({action: 'suspend', reason: 'Reported as misused'})).data?.status === 'suspended',
  );
  check('no double suspend', (await hold({action: 'suspend', reason: 'again'})).status === 409);
  check(
    'its verify page says suspended',
    (await call(`/identity/verify/${appr.bharatId}`)).error?.code === 'SUSPENDED',
  );
  check('a suspended ID cannot sign in', !(await pinLogin('482916')).data?.token);
  check(
    'the holder sees why',
    (await call('/identity/me', {token: user})).data?.suspension?.reason === 'Reported as misused',
  );
  check(
    'it shows in the suspended queue',
    (await call('/identity/staff/queue?status=suspended', {token: boss})).data?.some((d) => d._id === app1._id),
  );
  check('staff restore it', (await hold({action: 'restore'})).data?.status === 'approved');
  check('it signs in again', Boolean((await pinLogin('482916')).data?.token));

  // Changing an issued ID: the holder asks, the team approves, the ID shows the new details.
  const newAddr = {line: '7 Park Street', city: 'Kolkata', state: 'West Bengal', pincode: '700016'};
  const askChange = (body) => call('/identity/changes', {method: 'POST', token: user, body});
  check(
    'name and documents cannot be changed here',
    (await askChange({section: 'personal', values: {}})).status === 400,
  );
  check(
    'a change is checked like the form',
    (await askChange({section: 'address', values: {...newAddr, pincode: '12'}})).status === 400,
  );
  const ch = (await askChange({section: 'address', values: newAddr, note: 'Moved'})).data;
  check('the holder asks to change the address', ch?.status === 'pending', ch);
  check(
    'one waiting change at a time',
    (await askChange({section: 'contact', values: {mobile: '9876500000'}})).error?.code === 'OPEN',
  );
  const staffCh = (await call('/identity/staff/changes', {token: boss})).data?.find((c) => c._id === ch._id);
  check(
    'staff see the current and asked values',
    staffCh?.current?.city === 'Delhi' && staffCh?.data?.city === 'Kolkata',
  );
  check(
    'a customer cannot decide a change',
    (await call(`/identity/staff/changes/${ch._id}`, {method: 'PATCH', token: user, body: {decision: 'approve'}}))
      .status === 403,
  );
  check(
    'turning down needs a reason',
    (await call(`/identity/staff/changes/${ch._id}`, {method: 'PATCH', token: boss, body: {decision: 'reject'}}))
      .status === 400,
  );
  check(
    'staff approve the change',
    (await call(`/identity/staff/changes/${ch._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}})).data
      ?.status === 'approved',
  );
  check(
    'no double decision',
    (await call(`/identity/staff/changes/${ch._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}}))
      .status === 409,
  );
  const afterCh = (await call('/identity/me', {token: user})).data;
  check(
    'the ID shows the new address',
    afterCh?.sections?.address?.city === 'Kolkata' && afterCh?.state === 'West Bengal',
  );
  check(
    'the verify page shows the new state',
    (await call(`/identity/verify/${appr.bharatId}`)).data?.state === 'West Bengal',
  );
  const ch2 = (await askChange({section: 'contact', values: {mobile: '9876500000'}})).data;
  check(
    'the holder can take a waiting change back',
    (await call(`/identity/changes/${ch2._id}`, {method: 'DELETE', token: user})).status === 200,
  );

  // Checking a holder: the business sends them to Pirento's page; it never sees what they type.
  const testKey2 = (await call('/identity/business/me/keys', {method: 'POST', token: biz, body: {mode: 'test'}})).data
    .key;
  const back = 'https://ashabank.example/kyc/back';
  const startAuth = (key, body) => api('/auth/sessions', key, {method: 'POST', body: {returnUrl: back, ...body}});
  check(
    'a method our team did not allow is refused',
    (await startAuth(testKey2, {bharatId: T.approves, method: 'face'})).error?.code === 'METHOD_NOT_ALLOWED',
  );
  check(
    'biometrics are not available yet',
    (await startAuth(testKey2, {bharatId: T.approves, method: 'iris'})).status === 501,
  );
  check(
    'the return address must be on their own website',
    (await startAuth(testKey2, {bharatId: T.approves, method: 'pin_dob', returnUrl: 'https://evil.example/x'})).error
      ?.code === 'BAD_RETURN_URL',
  );
  const linkOf = (url) => {
    const u = new URL(url);
    return {id: u.pathname.split('/').pop(), t: u.searchParams.get('t')};
  };
  const s1 = (await startAuth(testKey2, {bharatId: T.approves, method: 'pin_dob', reference: 'LOGIN-1'})).data;
  check(
    'check session made with a Pirento link',
    s1?.status === 'pending' && s1.url.includes('/bharat-id/authorize/'),
    s1,
  );
  const l1 = linkOf(s1.url);
  check('the link needs its secret', (await call(`/identity/authorize/${l1.id}?t=wrong`)).status === 404);
  check(
    'the page shows who asks and how',
    (await call(`/identity/authorize/${l1.id}?t=${l1.t}`)).data?.businessName === 'Asha Bank Limited',
  );
  const verify = (l, body) => call(`/identity/authorize/${l.id}/verify`, {method: 'POST', body: {t: l.t, ...body}});
  check(
    'a wrong sandbox PIN is a wrong try',
    (await verify(l1, {pin: '000001', dob: SANDBOX_AUTH.dob})).data?.wrong === true,
  );
  const ok1 = (await verify(l1, {pin: SANDBOX_AUTH.pin, dob: SANDBOX_AUTH.dob})).data;
  check(
    'sandbox check passes, back to their site',
    ok1?.status === 'passed' && ok1.returnTo.startsWith(`${back}?session=`),
    ok1,
  );
  check('the business reads the result', (await api(`/auth/sessions/${s1.id}`, testKey2)).data?.status === 'passed');
  const s2 = (await startAuth(testKey2, {bharatId: T.declines, method: 'otp'})).data;
  check(
    'the sandbox decline ID fails',
    (await verify(linkOf(s2.url), {emailCode: SANDBOX_AUTH.code, mobileCode: SANDBOX_AUTH.code})).data?.status ===
      'failed',
  );
  const s3 = (await startAuth(liveKey.key, {bharatId: appr.bharatId, method: 'pin_dob'})).data;
  const l3 = linkOf(s3.url);
  check('live: a wrong PIN is a wrong try', (await verify(l3, {pin: '111222', dob: DOB})).data?.triesLeft === 4);
  check(
    'live: the holder passes with their PIN',
    (await verify(l3, {pin: '482916', dob: DOB})).data?.status === 'passed',
  );
  const s4 = (await startAuth(liveKey.key, {bharatId: appr.bharatId, method: 'otp'})).data;
  check(
    'live codes need a verified mobile on the account',
    (await call(`/identity/authorize/${linkOf(s4.url).id}/start`, {method: 'POST', body: {t: linkOf(s4.url).t}})).error
      ?.code === 'NO_MOBILE',
  );
  const seen = (await call('/identity/consents/log', {token: user})).data ?? [];
  check(
    'the holder sees who checked them',
    seen.some((r) => r.action === 'auth.request' && r.businessName === 'Verma Institute LLP') &&
      !JSON.stringify(seen).includes('"ip"'),
  );
  check(
    "staff see a business's log",
    (await call(`/identity/staff/business/${reqB._id}/log`, {token: boss})).data?.length > 3,
  );

  // Prepaid: live calls are paid from the owner's wallet at the price a superadmin sets.
  const prices = {verify: 2, consent: 3, pin_dob: 5, otp: 5, aadhaar_otp: 20, face: 20};
  check(
    'only a superadmin sets prices',
    (await call('/identity/staff/business/prices', {method: 'PUT', token: user, body: prices})).status === 403,
  );
  check(
    'prices set',
    (await call('/identity/staff/business/prices', {method: 'PUT', token: boss, body: prices})).data?.verify === 200,
  );
  const balance = async () => (await call('/wallet', {token: user})).data.balance;
  const before = await balance();
  await api(`/ids/${appr.bharatId}`, liveKey.key);
  check('a live verify is charged', before - (await balance()) === 200);
  await api(`/ids/${T.approves}`, testKey2);
  check('test calls are free', before - (await balance()) === 200);
  await call('/identity/staff/business/prices', {method: 'PUT', token: boss, body: {...prices, verify: 100000}});
  check(
    'not enough credit stops the call',
    (await api(`/ids/${appr.bharatId}`, liveKey.key)).error?.code === 'INSUFFICIENT_CREDIT',
  );
  await call('/identity/staff/business/prices', {
    method: 'PUT',
    token: boss,
    body: Object.fromEntries(Object.keys(prices).map((k) => [k, 0])),
  });
  check(
    'the dashboard shows the prices',
    (await call('/identity/business/me', {token: user})).data?.prices.verify === 0,
  );

  // Pirento Vault unlocks with this same PIN: tried here, before the lockout below. The unlock lasts ten minutes.
  vaultWrongUnlock = await call('/vault/unlock', {method: 'POST', token: user, body: {pin: '111111'}});
  vaultUnlock = await call('/vault/unlock', {method: 'POST', token: user, body: {pin: '482916'}});

  // Last, as it locks this PIN for 15 minutes: five wrong tries in a row lock it, even for the right PIN.
  for (let i = 0; i < 5; i++) await pinLogin('999888');
  check('the PIN locks after five wrong tries', (await pinLogin('482916')).error?.code === 'PIN_LOCKED');

  const reqC = bizReq({company: 'Nope Ltd'});
  await ask(reqC);
  const c = (await call('/identity/staff/business', {token: boss})).data?.find((b) => b.request.email === reqC.email);
  check('reject needs a reason', (await decide(c._id, 'reject')).status === 400);
  check('rejected', (await decide(c._id, 'reject', 'We could not confirm the company')).data?.status === 'rejected');
  check('a rejected email may ask again', (await ask(reqC)).status === 201);
}

// ── Intern exam ─────────────────────────────────────────────────────────
// Two "start"s at the same moment get one attempt, not two.
const racer = await login(`racer${Date.now()}@example.com`);
const starts = await Promise.all(
  [1, 2, 3].map(() =>
    call('/learning/exam/start', {method: 'POST', token: racer, body: {track: 'design', fullName: 'Ravi Kumar'}}),
  ),
);
check(
  'parallel starts share one attempt',
  starts.every((r) => r.status === 200) && new Set(starts.map((r) => r.data.id)).size === 1,
  starts.map((r) => r.status),
);
const ex = (
  await call('/learning/exam/start', {method: 'POST', token: user, body: {track: 'design', fullName: 'Asha Verma'}})
).data;
check('exam has no answers', ex?.questions.length === 10 && ex.questions.every((q) => !('answer' in q)), ex);
const again = (
  await call('/learning/exam/start', {method: 'POST', token: user, body: {track: 'design', fullName: 'Asha Verma'}})
).data;
check('resume same attempt', again?.id === ex.id);
const fail = (await call(`/learning/exam/${ex.id}/submit`, {method: 'POST', token: user, body: {answers: {}}})).data;
check('empty exam fails', fail?.passed === false && fail.percent === 0, fail);
check(
  'only first submit counts',
  (await call(`/learning/exam/${ex.id}/submit`, {method: 'POST', token: user, body: {answers: {}}})).status === 409,
);
check(
  'retry cooldown',
  (await call('/learning/exam/start', {method: 'POST', token: user, body: {track: 'design', fullName: 'A V'}}))
    .status === 429,
);
const ex2 = (
  await call('/learning/exam/start', {
    method: 'POST',
    token: user,
    body: {track: 'web-development', fullName: 'Asha Verma'},
  })
).data;
const key = Object.fromEntries(bankForSlug('web-development').map((q) => [q.id, q.answer]));
const pass = (await call(`/learning/exam/${ex2.id}/submit`, {method: 'POST', token: user, body: {answers: key}})).data;
check(
  'perfect exam passes with certificate',
  pass?.passed && /^PC-[0-9A-F]{8}$/.test(pass.certificate?.code ?? ''),
  pass,
);
const cv = (await call(`/learning/verify/${pass.certificate.code}`)).data;
check('certificate verifies publicly', cv?.fullName === 'Asha Verma' && cv.percent === 100 && !('userId' in cv), cv);
check(
  'no second certificate',
  (
    await call('/learning/exam/start', {
      method: 'POST',
      token: user,
      body: {track: 'web-development', fullName: 'Asha V'},
    })
  ).status === 409,
);
check('fake cert 404', (await call('/learning/verify/PC-00000000')).status === 404);

// Intern growth: points from what was done, a public portfolio, job alerts, a college following its students.
{
  const standing = (await call('/learning/me/standing', {token: user})).data;
  check('intern standing counts points and streaks', Number.isInteger(standing?.points) && standing.streak, standing);
  const handle = `asha${Date.now().toString(36)}`;
  const saved = (
    await call('/learning/me/portfolio', {
      method: 'PUT',
      token: user,
      body: {handle, public: true, fullName: 'Asha Verma', skills: ['HTML'], projects: []},
    })
  ).data;
  const page = (await call(`/learning/u/${handle}`)).data;
  check(
    'a public portfolio shows certificates, never an email',
    saved?.handle === handle && page?.name === 'Asha Verma' && !JSON.stringify(page).includes('@'),
    page,
  );
  check(
    'a bad portfolio name is refused',
    (
      await call('/learning/me/portfolio', {
        method: 'PUT',
        token: user,
        body: {handle: '-x', public: false, fullName: 'Asha'},
      })
    ).status === 400,
  );
  const alert = (await call('/learning/alerts', {method: 'POST', token: user, body: {keyword: 'react'}})).data;
  check('a job alert is saved', alert?.keyword === 'react', alert);
  const tpo = await login(`tpo${Date.now()}@example.com`);
  const college = (
    await call('/learning/colleges', {
      method: 'POST',
      token: tpo,
      body: {name: 'City College', city: 'Lucknow', contactName: 'R Gupta', phone: '9876500011'},
    })
  ).data;
  const approved = (
    await call(`/learning/staff/intern/colleges/${college?._id}`, {
      method: 'PATCH',
      token: boss,
      body: {action: 'approve'},
    })
  ).data;
  check('staff approve a college and it gets a code', /^C[0-9A-F]{6}$/.test(approved?.code ?? ''), approved);
  check(
    'a student joins with the code',
    (await call('/learning/me/college', {method: 'POST', token: user, body: {code: approved?.code}})).status === 201,
  );
  const students = (await call('/learning/colleges/me/students', {token: tpo})).data;
  check('the college sees its student', students?.length === 1, students);
  await call('/learning/me/college', {method: 'DELETE', token: user});
}

// ── Vault ───────────────────────────────────────────────────────────────
check(
  'a locked vault will not take a file or show a password',
  (await call('/vault/credentials', {method: 'POST', token: user, body: {label: 'x', password: 'y'}})).error?.code ===
    'VAULT_LOCKED',
);
check(
  'a wrong Bharat ID PIN does not unlock the vault',
  vaultWrongUnlock.error?.code === 'PIN_WRONG',
  vaultWrongUnlock,
);
const unlocked = vaultUnlock.data;
check('the Bharat ID PIN unlocks the vault for a while', Boolean(unlocked?.unlock), vaultUnlock);
const U = {'x-vault-unlock': unlocked.unlock};
const up = await fetch(B + '/vault/files', {
  method: 'POST',
  headers: {
    ...U,
    authorization: `Bearer ${user}`,
    'content-type': 'application/octet-stream',
    'x-file-name': encodeURIComponent('नोट.json'),
    'x-file-type': 'application/json',
  },
  body: '{"secret":"hello"}',
});
const file = (await up.json()).data;
check('upload', up.status === 201 && file.size === 18, file);
const dl = await fetch(B + `/vault/files/${file._id}`, {headers: {...U, authorization: `Bearer ${user}`}});
check(
  'download decrypts',
  (await dl.text()) === '{"secret":"hello"}' && /attachment/.test(dl.headers.get('content-disposition')),
);
check(
  'other user cannot download',
  // 403 for someone without a Bharat ID, 404 for anyone else: either way, never the file.
  [403, 404].includes(
    (await fetch(B + `/vault/files/${file._id}`, {headers: {authorization: `Bearer ${boss}`}})).status,
  ),
);
const cred = (
  await call('/vault/credentials', {
    method: 'POST',
    token: user,
    headers: U,
    body: {label: 'Bank', username: 'asha', password: 'p@ss'},
  })
).data;
const list2 = (await call('/vault/credentials', {token: user})).data;
check('password not in list', list2.length === 1 && !JSON.stringify(list2).includes('p@ss'));
check(
  'reveal password',
  (await call(`/vault/credentials/${cred._id}/secret`, {token: user, headers: U})).data?.password === 'p@ss',
);
const labelled = (
  await call(`/vault/files/${file._id}`, {method: 'PATCH', token: user, body: {label: 'PAN', expiresOn: '2030-01-31'}})
).data;
check(
  'a vault file takes a label and an expiry date',
  labelled?.label === 'PAN' && labelled.expiresOn?.startsWith('2030-01-31'),
  labelled,
);
check(
  'only known labels',
  (await call(`/vault/files/${file._id}`, {method: 'PATCH', token: user, body: {label: 'Secret stuff'}})).status ===
    400,
);
check(
  "someone else's file cannot be labelled",
  [403, 404].includes(
    (await call(`/vault/files/${file._id}`, {method: 'PATCH', token: boss, body: {label: 'PAN'}})).status,
  ),
);
check(
  'delete file',
  (await call(`/vault/files/${file._id}`, {method: 'DELETE', token: user, headers: U})).data?.deleted,
);
check(
  'a file deleted twice gives its space back once',
  (await call(`/vault/files/${file._id}`, {method: 'DELETE', token: user, headers: U})).status === 404,
);
await call('/vault/credentials', {
  method: 'POST',
  token: user,
  headers: U,
  body: {label: 'Mail', username: 'asha', password: 'p@ss'},
});
await call('/vault/credentials', {
  method: 'POST',
  token: user,
  headers: U,
  body: {label: 'Shop', username: 'asha', password: 'Monsoon-Train-42'},
});
const health = await call('/vault/credentials/health', {token: user});
check(
  'password health: weak and reused, never the password',
  health.data?.weak === 2 &&
    health.data.reused === 2 &&
    health.data.items.length === 3 &&
    !JSON.stringify(health).includes('p@ss') &&
    !JSON.stringify(health).includes('Monsoon'),
  health.data,
);
check(
  'health is per person',
  ((r) => r.status === 403 || r.data?.items.every((i) => i._id !== cred._id))(
    await call('/vault/credentials/health', {token: boss}),
  ),
);

// Vault records and the legacy plan: a record kept sealed, the nominee from Bharat ID, the check-in reminders, the
// team's call, the certificate, the release, and the nominee opening only what was released.
check(
  'a vault record needs the unlock',
  (await call('/vault/records', {method: 'POST', token: user, body: {kind: 'note', title: 'x', fields: {text: 'y'}}}))
    .error?.code === 'VAULT_LOCKED',
);
check(
  'a vault record is checked against its kind',
  (
    await call('/vault/records', {
      method: 'POST',
      token: user,
      headers: U,
      body: {kind: 'bank', title: 'SBI', fields: {balance: 'lots'}},
    })
  ).status === 400,
);
const bankRec = (
  await call('/vault/records', {
    method: 'POST',
    token: user,
    headers: U,
    body: {
      kind: 'bank',
      title: 'SBI savings',
      fields: {bank: 'SBI', accountNo: '00012345678', balance: '25000'},
      release: true,
    },
  })
).data;
const policyRec = (
  await call('/vault/records', {
    method: 'POST',
    token: user,
    headers: U,
    body: {
      kind: 'insurance',
      title: 'Term plan',
      fields: {insurer: 'LIC', policyNo: 'P-778899', cover: '5000000'},
      release: true,
    },
  })
).data;
const privateRec = (
  await call('/vault/records', {
    method: 'POST',
    token: user,
    headers: U,
    body: {kind: 'note', title: 'Private diary', fields: {text: 'only mine'}},
  })
).data;
const recList = (await call('/vault/records', {token: user})).data;
check(
  'records list titles, never their fields',
  recList?.length === 3 && !JSON.stringify(recList).includes('00012345678'),
  recList,
);
check(
  'a record opens with the unlock',
  (await call(`/vault/records/${bankRec._id}`, {token: user, headers: U})).data?.fields.accountNo === '00012345678',
);
check(
  "someone else's record stays closed",
  [403, 404].includes((await call(`/vault/records/${bankRec._id}`, {token: boss, headers: U})).status),
);
check(
  'a password can be set to go to the nominee',
  (
    await call(`/vault/credentials/${cred._id}/release`, {
      method: 'PATCH',
      token: user,
      headers: U,
      body: {release: true},
    })
  ).data?.release === true,
);
// Linked accounts through Digio's Account Aggregator (the stand-in under /fiu_api).
{
  check('linked accounts are on with the stand-in', (await call('/vault/links', {token: user})).data?.on === true);
  check(
    'linking needs the unlock',
    (await call('/vault/links', {method: 'POST', token: user})).error?.code === 'VAULT_LOCKED',
  );
  const started = (await call('/vault/links', {method: 'POST', token: user, headers: U})).data;
  check(
    'a consent request for the SDK',
    /^CRD/.test(started?.consentRequestId ?? '') && started.gatewayToken && started.customerId,
    started,
  );
  const waiting = (await call(`/vault/links/${started?._id}/refresh`, {method: 'POST', token: user})).data;
  check('it waits for the approval', waiting?.status === 'pending' && waiting.stored === 0, waiting);
  await fetch(`${DIGIO}/__test/aa/${started?.consentRequestId}`, {method: 'POST', body: '{}'});
  const got = (await call(`/vault/links/${started?._id}/refresh`, {method: 'POST', token: user})).data;
  check('approved: the holdings come in', got?.status === 'active' && got.stored === 3, got);
  const fetched = (await call('/vault/records', {token: user})).data.filter((r) => r.source === 'digio');
  check(
    'one record per fund, demat and policy',
    ['mutual-fund', 'stock', 'insurance'].every((k) => fetched.some((r) => r.kind === k)) &&
      fetched.every((r) => r.release === false),
    fetched,
  );
  const fund = fetched.find((r) => r.kind === 'mutual-fund');
  check(
    'a fund is valued at units × NAV, sealed',
    (await call(`/vault/records/${fund?._id}`, {token: user, headers: U})).data?.fields.value === '600',
  );
  await call(`/vault/links/${started?._id}/refresh`, {method: 'POST', token: user});
  check(
    'checking again adds nothing twice',
    (await call('/vault/records', {token: user})).data.filter((r) => r.source === 'digio').length === 3,
  );
  check(
    'a webhook without the signature is refused',
    (await call('/vault/digio/webhook', {method: 'POST', body: {event: 'FI_AVAILABLE', payload: {}}})).status === 400,
  );
  const removed = (await call(`/vault/links/${started?._id}`, {method: 'DELETE', token: user, headers: U})).data;
  check(
    'removing the link removes what it fetched',
    removed?.records === 3 && (await call('/vault/records', {token: user})).data.length === 3,
    removed,
  );
}
// Net worth and the will.
{
  check('net worth needs the unlock', (await call('/vault/networth', {token: user})).error?.code === 'VAULT_LOCKED');
  const worth = (await call('/vault/networth', {token: user, headers: U})).data;
  check(
    'net worth adds the bank balance, keeps cover apart',
    worth?.assets === 25000 && worth.net === 25000 && worth.cover === 5000000,
    worth,
  );
  const willRec = (
    await call('/vault/records', {
      method: 'POST',
      token: user,
      headers: U,
      body: {
        kind: 'will',
        title: 'My registered will',
        fields: {executor: 'Rahul', regNo: 'REG-2026-77', office: 'Sub-Registrar, Pune', regDate: '2026-05-01'},
      },
    })
  ).data;
  check('the will details are kept', willRec?.kind === 'will', willRec);
  const upload = await fetch(`${B}/vault/files`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${user}`,
      ...U,
      'content-type': 'application/octet-stream',
      'x-file-name': 'registered-will.pdf',
      'x-file-type': 'application/pdf',
    },
    body: Buffer.from('%PDF-1.4 a will'),
  });
  const willFile = (await upload.json()).data;
  const labelled = (await call(`/vault/files/${willFile?._id}`, {method: 'PATCH', token: user, body: {label: 'Will'}}))
    .data;
  check('the registered copy is filed as the will', labelled?.label === 'Will', labelled);
  check(
    'the will draft checks its input',
    (await call('/ai/assist/willDraft', {method: 'POST', token: user, body: {}})).status === 400,
  );
  // Leave the vault as the release checks below expect it.
  await call(`/vault/records/${willRec?._id}`, {method: 'DELETE', token: user, headers: U});
  await call(`/vault/files/${willFile?._id}`, {method: 'DELETE', token: user, headers: U});
}
const legacy0 = (await call('/vault/legacy', {token: user})).data;
check(
  'the nominee comes from Bharat ID, mobile masked',
  legacy0?.contacts.nominee.mobile === '••••• •0001' && legacy0.plan === null && legacy0.releasing.records === 2,
  legacy0,
);
check(
  'the legacy plan needs the unlock',
  (await call('/vault/legacy', {method: 'POST', token: user, body: {consent: true}})).error?.code === 'VAULT_LOCKED',
);
const planOn = (await call('/vault/legacy', {method: 'POST', token: user, headers: U, body: {consent: true}})).data;
check('the legacy plan is on', planOn?.stage === 'active', planOn);
const person = (
  await call('/vault/people', {
    method: 'POST',
    token: user,
    headers: U,
    body: {role: 'nominee', name: 'Ravi Kumar', relation: 'Son', mobile: '9000000002'},
  })
).data;
check('a second nominee is added, mobile masked', person?.mobile === '••••• •0002', person);
const vaultNote = (
  await call('/vault/messages', {
    method: 'POST',
    token: user,
    headers: U,
    body: {to: 'all', title: 'For you', body: 'Look after each other.'},
  })
).data;
check(
  'a message for every nominee is kept sealed',
  vaultNote?.title === 'For you' && !('body' in vaultNote),
  vaultNote,
);
check('the vault calendar answers', Array.isArray((await call('/vault/calendar', {token: user})).data));
const VAULT = process.env.VAULT_URL ?? 'http://127.0.0.1:4007';
const runCheckins = (monthsAhead) =>
  fetch(VAULT + '/internal/checkins', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-internal-key': process.env.INTERNAL_KEY ?? 'dev-only-internal-key',
    },
    body: JSON.stringify({at: new Date(Date.now() + monthsAhead * 30 * 86_400_000 + 3_600_000).toISOString()}),
  });
const caseList = async () => (await call('/vault/staff/cases', {token: boss})).data?.items ?? [];
check(
  'an active plan is not in the team queue',
  !(await caseList()).some((c) => c.userId === legacy0?.plan?.userId && c.stage !== 'active'),
);
await runCheckins(4);
check('four quiet months: the first reminder', (await call('/vault/legacy', {token: user})).data?.plan.reminders === 1);
await runCheckins(5);
await runCheckins(6);
const after6 = (await call('/vault/legacy', {token: user})).data?.plan;
check('a reminder in the 4th, 5th and 6th month', after6?.stage === 'reminding' && after6.reminders === 3, after6);
await runCheckins(7);
const queued = (await caseList()).find((c) => c.stage === 'call-nominee');
check('then the case waits for the team to call the nominee', Boolean(queued), await caseList());
const caseId = queued?._id;
check('a customer cannot open the team queue', (await call('/vault/staff/cases', {token: user})).status === 403);
const caseView = (await call(`/vault/staff/cases/${caseId}`, {token: boss})).data;
check(
  'the team sees who to call, never what is inside',
  caseView?.contacts.nominee.mobile === '9876500001' &&
    caseView.policies.length === 0 &&
    !JSON.stringify(caseView).includes('00012345678'),
  caseView,
);
check(
  'no certificate before the nominee is reached',
  (
    await call(`/vault/staff/cases/${caseId}/certificate`, {
      method: 'POST',
      token: boss,
      body: {number: 'DC-1', issuedBy: 'MCD', date: '2026-01-10'},
    })
  ).status === 409,
);
check(
  'a call that reaches the nominee',
  (
    await call(`/vault/staff/cases/${caseId}/call`, {
      method: 'POST',
      token: boss,
      body: {outcome: 'reached', note: 'Spoke to Rahul'},
    })
  ).data?.stage === 'nominee-reached',
);
check(
  'API Setu is offered with its issuers',
  (await call('/vault/staff/certificate-issuers', {token: boss})).data?.issuers.some((i) => i.id === 'chennaicorp'),
);
check(
  'a certificate the issuer does not have is refused',
  (
    await call(`/vault/staff/cases/${caseId}/certificate`, {
      method: 'POST',
      token: boss,
      body: {issuer: 'chennaicorp', params: {REGNO: 'NOTFOUND', DATEOFDEATH: '10/01/2026'}},
    })
  ).error?.code === 'NO_CERTIFICATE',
);
const certified = (
  await call(`/vault/staff/cases/${caseId}/certificate`, {
    method: 'POST',
    token: boss,
    body: {issuer: 'chennaicorp', params: {REGNO: '2026/04/045/001204/0', DATEOFDEATH: '10/01/2026'}},
  })
).data;
check(
  'the death certificate, checked with the issuer through API Setu',
  certified?.stage === 'verified' &&
    certified.certificate.method === 'api-setu' &&
    /^[0-9a-f]{64}$/.test(certified.certificate.pdfHash),
  certified,
);
const released = (await call(`/vault/staff/cases/${caseId}/release`, {method: 'POST', token: boss})).data;
check(
  'a superadmin releases it to each nominee, one link each',
  released?.stage === 'released' &&
    released.links?.length === 2 &&
    released.links.every((l) => /\/vault\/release\//.test(l.link)),
  released,
);
const relToken = released?.links?.find((l) => l.name !== 'Ravi Kumar')?.link.split('/vault/release/')[1];
check(
  'the release link needs the code from the nominee mobile',
  (await call(`/vault/release/${relToken}/open`, {method: 'POST', body: {code: '000000'}})).status >= 400,
);
const relCode = (await call(`/vault/release/${relToken}/code`, {method: 'POST'})).data;
check('a code goes to the nominee mobile', relCode?.sentTo?.endsWith('0001'), relCode);
const opened = (await call(`/vault/release/${relToken}/open`, {method: 'POST', body: {code: relCode?.devCode}})).data;
check(
  'the nominee sees only what was released',
  opened?.records.length === 2 &&
    opened.records.some((r) => r.fields.accountNo === '00012345678') &&
    !JSON.stringify(opened).includes('only mine') &&
    opened.credentials.some((c) => c.password === 'p@ss') &&
    opened.messages.some((m) => m.body === 'Look after each other.') &&
    opened.owner.bharatId,
  opened,
);
const caseAfter = (await call(`/vault/staff/cases/${caseId}`, {token: boss})).data;
check(
  'after release the team sees the policy to help claim',
  caseAfter?.policies.some((p) => p.insurer === 'LIC' && p.policyNo === 'P-778899') && caseAfter.claims.length === 1,
  caseAfter,
);
check(
  'the team tracks the insurance claim',
  (
    await call(`/vault/staff/cases/${caseId}/claims/${policyRec._id}`, {
      method: 'PATCH',
      token: boss,
      body: {status: 'filed', note: 'Sent to LIC'},
    })
  ).data?.status === 'filed',
);
const vaultLog = (await call('/vault/log', {token: user})).data;
check(
  'every action is in the log, its chain whole',
  vaultLog?.intact === true &&
    ['record.add', 'linked.fetched', 'legacy.on', 'reminder', 'certificate.api-setu', 'released', 'release.open'].every(
      (a) => vaultLog.items.some((i) => i.action === a),
    ),
  vaultLog,
);
check('a record kept private never reaches the nominee', !JSON.stringify(opened).includes(String(privateRec?._id)));

const usage = (await call('/ai/usage', {token: user})).data;
check('AI usage meter', usage?.limit === 30 && usage.used === 0, usage);

// ── Support ─────────────────────────────────────────────────────────────
const t = (
  await call('/support', {
    method: 'POST',
    token: user,
    body: {subject: 'Where is my GST?', message: 'Any update please'},
  })
).data;
check('ticket number', t?.ticketNo > 10_000_000 && t.status === 'open', t);
check(
  'other user cannot read ticket',
  (await call(`/support/${t._id}`, {token: await login(`y${Date.now()}@example.com`)})).status === 404,
);
const ans = (await call(`/support/${t._id}/messages`, {method: 'POST', token: boss, body: {body: 'Filed today.'}}))
  .data;
check('staff reply → answered', ans?.status === 'answered' && ans.messages.at(-1).from === 'staff', ans);
const back = (await call(`/support/${t._id}/messages`, {method: 'POST', token: user, body: {body: 'Thanks!'}})).data;
check('customer reply → open', back?.status === 'open');
check('close', (await call(`/support/${t._id}/close`, {method: 'POST', token: user})).data?.status === 'closed');
const rated = await call(`/support/${t._id}/rating`, {method: 'POST', token: user, body: {stars: 2, comment: 'Slow'}});
check('the customer rates a closed request', rated.data?.rating?.stars === 2, rated);
check(
  'once only',
  (await call(`/support/${t._id}/rating`, {method: 'POST', token: user, body: {stars: 5}})).status === 409,
);

// ── Sessions: refresh rotation, logout ──────────────────────────────────
async function loginWithCookie(email) {
  const {data} = await call('/auth/otp/request', {method: 'POST', body: {email}});
  const r = await fetch(B + '/auth/otp/verify', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({email, code: data.devCode, acceptTerms: true}),
  });
  const cookie = r.headers.get('set-cookie')?.split(';')[0];
  return {token: (await r.json()).data.token, cookie};
}
const sess = await loginWithCookie(`s${Date.now()}@example.com`);
check('refresh cookie is httpOnly', /^pirento_rt=/.test(sess.cookie ?? ''));
const r1 = await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: sess.cookie}});
const next = r1.headers.get('set-cookie')?.split(';')[0];
check('refresh issues a new token', r1.status === 200 && next && next !== sess.cookie);
check(
  'old refresh token is single-use',
  (await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: sess.cookie}})).status === 401,
);
await fetch(B + '/auth/logout', {method: 'POST', headers: {cookie: next}});
check('logout revokes', (await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: next}})).status === 401);

// ── Admin: roles ────────────────────────────────────────────────────────
const staffer = await loginWithCookie(`staff${Date.now()}@example.com`);
check('customer cannot list users', (await call('/auth/admin/users', {token: user})).status === 403);
const found = (await call(`/auth/admin/users?q=${encodeURIComponent('staff')}`, {token: boss})).data;
const target = found.users.find((u) => u.email.startsWith('staff'));
check('admin can search users', found.total > 0 && target);
const bossId = (await call('/auth/admin/users?q=boss%40example.com', {token: boss})).data.users[0]._id;
// Customer 360: each product's summary, the team's notes and tags, never shown to the person.
{
  const meId = (await call('/auth/me', {token: user})).data._id;
  const view = (await call(`/auth/admin/users/${meId}/overview`, {token: boss})).data;
  check('the account across Pirento', view && 'wallet' in view && 'orders' in view, view && Object.keys(view));
  const noted = await call(`/auth/admin/users/${meId}/notes`, {
    method: 'POST',
    token: boss,
    body: {text: 'Called, wants a callback'},
  });
  check('the team writes a note', noted.status === 201 && noted.data.at(-1).by === 'boss@example.com');
  const tagged = await call(`/auth/admin/users/${meId}/tags`, {
    method: 'PUT',
    token: boss,
    body: {tags: ['VIP', 'vip', 'business']},
  });
  check('tags are kept once, in small letters', tagged.data?.join() === 'vip,business', tagged.data);
  check(
    'a bad tag is refused',
    (await call(`/auth/admin/users/${meId}/tags`, {method: 'PUT', token: boss, body: {tags: ['<b>']}})).status === 400,
  );
  const read = (await call(`/auth/admin/users/${meId}`, {token: boss})).data;
  check('the user page shows them', read.staffNotes?.length >= 1 && read.tags?.includes('vip'));
  const mine = (await call('/auth/me', {token: user})).data;
  check('the person never sees them', !('staffNotes' in mine) && !('tags' in mine));
  check(
    'customers cannot write notes',
    (await call(`/auth/admin/users/${meId}/notes`, {method: 'POST', token: user, body: {text: 'hello there'}}))
      .status === 403,
  );
}
check(
  'cannot change own role',
  (await call(`/auth/admin/users/${bossId}/role`, {method: 'PATCH', token: boss, body: {role: 'customer'}})).status ===
    400,
);
const promoted = (
  await call(`/auth/admin/users/${target._id}/role`, {method: 'PATCH', token: boss, body: {role: 'staff'}})
).data;
check('promote to staff', promoted?.role === 'staff');
check(
  'role change ends sessions',
  (await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: staffer.cookie}})).status === 401,
);
const staffToken = (await loginWithCookie(target.email)).token;
check('new staff sees the queue', (await call('/orders/staff/queue', {token: staffToken})).status === 200);
const stats = (await call('/orders/staff/stats', {token: boss})).data;
check('order stats', stats?.revenue > 0 && stats.byStatus.completed >= 1, stats);

// ── Admin: booking a service for a customer ────────────────────────────
const customerMe = (await call('/auth/me', {token: user})).data;
const bookFor = customerMe.email.slice(0, 8);
check(
  'operations can find a customer to book for',
  ((await call(`/auth/admin/customers?q=${encodeURIComponent(bookFor)}`, {token: staffToken})).data ?? []).some(
    (c) => c._id === customerMe._id && c.passwordHash === undefined && c.role === undefined,
  ),
);
check('customers cannot search customers', (await call('/auth/admin/customers?q=exam', {token: user})).status === 403);
const book = (token, body) => call('/orders/staff/book', {method: 'POST', token, body});
const bookedRes = await book(staffToken, {
  userId: customerMe._id,
  serviceSlug: 'gst-registration',
  intake,
  note: 'As discussed on the call',
  amount: 1,
});
const booked = bookedRes.data;
check(
  'staff book a service for a customer',
  bookedRes.status === 201 && booked.status === 'pending_payment' && booked.userId === customerMe._id,
  bookedRes,
);
const gstPrice = (await call('/catalog/prices')).data?.['gst-registration']?.price ?? 999;
check('a booking is priced by the server', booked?.amount === gstPrice * 100 && booked.bookedBy?.email);
const foundOrder = (await call(`/orders/staff/queue?q=${booked?.orderNo}`, {token: staffToken})).data ?? [];
check('find an order by number, any status', foundOrder.length === 1 && foundOrder[0].status === 'pending_payment');
check(
  'find orders by customer email',
  ((await call(`/orders/staff/queue?q=${encodeURIComponent(customerMe.email)}`, {token: boss})).data ?? []).every(
    (o) => o.email === customerMe.email,
  ),
);
check(
  'the customer sees the booking and the note',
  (await call(`/orders/${booked?._id}`, {token: user})).data?.messages?.[0]?.body === 'As discussed on the call',
);
check(
  'booking checks the answers',
  (await book(staffToken, {userId: customerMe._id, serviceSlug: 'gst-registration'})).status === 400,
);
check(
  'booking needs a customer account',
  (await book(staffToken, {userId: bossId, serviceSlug: 'gst-registration', intake})).status === 400,
);
check('customers cannot book', (await book(user, {})).status === 403);
const bookedPack = (
  await book(staffToken, {userId: customerMe._id, serviceSlug: 'gst-registration', packageId: 'premium', intake})
).data;
check('staff book a chosen package', bookedPack?.amount === 699900 && bookedPack.package?.id === 'premium', bookedPack);
check(
  'an unknown extra payment cannot be refunded',
  (await call(`/orders/staff/${booked._id}/refund-extra/pay_nope`, {method: 'POST', token: boss})).status === 404,
);
check(
  'only finance and superadmins refund',
  (await call(`/orders/staff/${booked._id}/refund-extra/pay_nope`, {method: 'POST', token: staffToken})).status === 403,
);

// ── Admin: staff roles, panels, suspension, audit trail ─────────────────
const sup = await loginWithCookie(`support${Date.now()}@example.com`);
const supUser = (await call(`/auth/admin/users?q=${encodeURIComponent('support')}`, {token: boss})).data.users[0];
await call(`/auth/admin/users/${supUser._id}/role`, {method: 'PATCH', token: boss, body: {role: 'support'}});
const supToken = (await loginWithCookie(supUser.email)).token;

// ── Staff start a Bharat ID for someone who is not signed in ───────────────
{
  const who = `walkin${Date.now()}@example.com`;
  const enrol = (token, body) => call('/identity/staff/enrol', {method: 'POST', token, body});
  const body = {email: who, name: 'Ravi Kumar', mobile: '9876500005', agreed: true};
  check('customers cannot start one for someone', (await enrol(user, body)).status === 403);
  check('the terms must be confirmed', (await enrol(supToken, {...body, agreed: false})).status === 400);
  check('the mobile is checked', (await enrol(supToken, {...body, mobile: '12345'})).status === 400);
  const en = (await enrol(supToken, body)).data;
  check(
    'any staffer starts it; the link goes by email and SMS',
    en?.nextStep === 'Personal details' && en.sent?.email && en.sent.sms && en.sent.devLink && en.enrolledBy?.email,
    en,
  );
  check(
    'they see what they started',
    (await call('/identity/staff/enrol', {token: supToken})).data?.some((d) => d._id === en._id),
  );
  check('customers cannot list them', (await call('/identity/staff/enrol', {token: user})).status === 403);
  const step = (
    await call(`/identity/staff/enrol/${en._id}/draft/personal`, {
      method: 'PUT',
      token: supToken,
      body: {fullName: 'Ravi Kumar', fatherName: 'Mohan Kumar', dob: '1988-02-03', gender: 'Male'},
    })
  ).data;
  check('the staffer fills a step with them', step?.nextStep === 'Identity documents', step);
  const linkToken = new URL(en.sent.devLink).searchParams.get('token');
  const viaLink = (await call('/auth/otp/link', {method: 'POST', body: {token: linkToken}})).data;
  check('the link signs them in, no password or code', Boolean(viaLink?.token) && viaLink.user.email === who);
  check(
    'the link works once',
    (await call('/auth/otp/link', {method: 'POST', body: {token: linkToken}})).error?.code === 'LINK_INVALID',
  );
  const theirs = (await call('/identity/me', {token: viaLink.token})).data;
  check(
    'they carry on where the staffer stopped',
    theirs?.sections?.personal?.fullName === 'Ravi Kumar' && theirs.reminders?.nextAt,
  );
  const again = (await call(`/identity/staff/enrol/${en._id}/remind`, {method: 'POST', token: supToken})).data;
  check('the link can be sent again', again?.devLink && again.devLink !== en.sent.devLink);
  // Enrolment centres: a QR that starts an application on the person's own phone.
  check(
    'support cannot make centres',
    (await call('/identity/staff/centres', {method: 'POST', token: supToken, body: {name: 'Main desk', city: 'Delhi'}}))
      .status === 403,
  );
  const centre = (
    await call('/identity/staff/centres', {method: 'POST', token: boss, body: {name: 'Main desk', city: 'Delhi'}})
  ).data;
  check('centre made with a QR code', /^[A-Z0-9]{6}$/.test(centre?.code ?? ''), centre);
  check('anyone sees an open centre', (await call(`/identity/centres/${centre.code}`)).data?.name === 'Main desk');
  const walker = await login(`qr${Date.now()}@example.com`);
  check(
    'an unknown centre is refused',
    (await call('/identity/start', {method: 'POST', token: walker, body: {centre: 'ZZZZZZ'}})).error?.code ===
      'CENTRE_CLOSED',
  );
  const fromQr = (
    await call('/identity/start', {method: 'POST', token: walker, body: {centre: centre.code.toLowerCase()}})
  ).data;
  check(
    'scanning starts the application at the centre',
    fromQr?.status === 'draft' && fromQr.centre?.code === centre.code,
    fromQr,
  );
  check(
    'staff see what the QR started',
    (await call('/identity/staff/centres', {token: supToken})).data?.find((c) => c.code === centre.code)?.counts
      ?.draft === 1,
  );
  await call(`/identity/staff/centres/${centre._id}`, {
    method: 'PATCH',
    token: boss,
    body: {name: 'Main desk', city: 'Delhi', active: false},
  });
  check('a closed centre stops starting applications', (await call(`/identity/centres/${centre.code}`)).status === 404);
  const userEmail = (await call('/auth/me', {token: user})).data?.email;
  check(
    'not for someone already issued',
    (await enrol(supToken, {...body, email: userEmail})).error?.code === 'ALREADY_APPLIED',
  );
}
check('support sees tickets', (await call('/support/staff/queue', {token: supToken})).status === 200);
check('support cannot see orders', (await call('/orders/staff/queue', {token: supToken})).status === 403);
check('support cannot see the ledger', (await call('/wallet/staff/transactions', {token: supToken})).status === 403);
check('support can look up users', (await call('/auth/admin/users', {token: supToken})).status === 200);
check(
  'support cannot change roles',
  (await call(`/auth/admin/users/${target._id}/role`, {method: 'PATCH', token: supToken, body: {role: 'customer'}}))
    .status === 403,
);
check('staff cannot read the audit trail', (await call('/auth/admin/audit', {token: staffToken})).status === 403);
const signups = (await call('/auth/admin/stats', {token: boss})).data;
check('signups per day', signups?.total > 0 && signups.signups.at(-1)?.count > 0, signups);
const daily = (await call('/orders/staff/daily', {token: boss})).data;
check('orders per day', daily?.at(-1)?.count > 0, daily);
const ledger = (await call('/wallet/staff/transactions', {token: boss})).data;
check('ledger across accounts', ledger?.transactions.length > 0 && ledger.held >= 0, ledger);
const someone = ledger.transactions[0].userId;
check('one wallet', typeof (await call(`/wallet/staff/user/${someone}`, {token: supToken})).data?.balance === 'number');
check('one person orders', Array.isArray((await call(`/orders/staff/user/${someone}`, {token: boss})).data));
check('certificates list', Array.isArray((await call('/learning/staff/certificates', {token: boss})).data));
check('identity per user', (await call(`/identity/staff/user/${someone}`, {token: boss})).status === 200);
const susp = (
  await call(`/auth/admin/users/${supUser._id}/suspend`, {method: 'PATCH', token: boss, body: {suspended: true}})
).data;
check('suspend', susp?.suspended === true);
check(
  'suspended cannot refresh',
  (await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: sup.cookie}})).status === 401,
);
{
  const {data} = await call('/auth/otp/request', {method: 'POST', body: {email: supUser.email}});
  const r = await call('/auth/otp/verify', {method: 'POST', body: {email: supUser.email, code: data.devCode}});
  check('suspended cannot sign in', r.status === 403 && r.error?.code === 'SUSPENDED', r);
}
await call(`/auth/admin/users/${supUser._id}/suspend`, {method: 'PATCH', token: boss, body: {suspended: false}});
check('restored can sign in', Boolean((await loginWithCookie(supUser.email)).token));
// Each action asked for on its own: the trail shows 100 rows a page.
const auditHas = async (actions) =>
  new Set(
    (
      await Promise.all(
        actions.map(async (a) =>
          (await call(`/auth/admin/audit?action=${encodeURIComponent(a)}`, {token: boss})).data?.items?.some(
            (r) => r.action === a,
          )
            ? a
            : null,
        ),
      )
    ).filter(Boolean),
  );
const actions = await auditHas([
  'role.change',
  'account.suspend',
  'account.restore',
  'order.completed',
  'bharat-id.approve',
  'ticket.reply',
]);
check(
  'audit trail records staff actions',
  ['role.change', 'account.suspend', 'account.restore', 'order.completed', 'bharat-id.approve', 'ticket.reply'].every(
    (a) => actions.has(a),
  ),
  [...actions],
);

// ── Pirento One + Giftox ────────────────────────────────────────────────
// The partner is `user`, who holds an issued Bharat ID by now; `buyer` orders through their link.
const buyer = await login(`buyer${Date.now()}@example.com`);
const partner = (await call('/orders/partner/join', {method: 'POST', token: user})).data;
check('partner code', /^P[0-9A-F]{6}$/.test(partner?.code ?? ''), partner);
check(
  'join is idempotent',
  (await call('/orders/partner/join', {method: 'POST', token: user})).data?.code === partner.code,
);
{
  // The member certificate: PO- and the code, read on Verify; finance takes a member off and puts them back.
  const certNo = `PO-${partner.code.slice(1)}`;
  const cert = (await call(`/orders/one/certificates/${certNo.toLowerCase()}`)).data;
  check(
    'One certificate verifies with the name and Bharat ID last 4, no money',
    cert?.valid === true && cert.name && cert.last4 === appr.bharatId.slice(-4) && !('plan' in cert),
    cert,
  );
  check('an unknown One certificate is 404', (await call('/orders/one/certificates/PO-000000')).status === 404);
  check(
    'a customer cannot take a member off',
    (
      await call(`/orders/staff/one/members/${partner.code}/remove`, {
        method: 'POST',
        token: user,
        body: {reason: 'x'.repeat(5)},
      })
    ).status === 403,
  );
  const off = await call(`/orders/staff/one/members/${partner.code}/remove`, {
    method: 'POST',
    token: boss,
    body: {reason: 'Shared a wrong price with a client.'},
  });
  check('finance takes a member off', off.status === 200, off);
  check(
    'a removed member shows as no longer valid',
    (await call(`/orders/one/certificates/${certNo}`)).data?.ended === 'removed',
  );
  check(
    'a removed member cannot book',
    (await call('/orders/partner/training', {token: user})).error?.code === 'MEMBER_REMOVED',
  );
  check(
    'a member is restored once',
    (await call(`/orders/staff/one/members/${partner.code}/restore`, {method: 'POST', token: boss})).status === 200 &&
      (await call(`/orders/staff/one/members/${partner.code}/restore`, {method: 'POST', token: boss})).status === 409,
  );
  check('restored certificate is valid again', (await call(`/orders/one/certificates/${certNo}`)).data?.valid === true);
}
const gift = {
  phone: '9876500000',
  recipientName: 'Ravi',
  address: '12 MG Road, Pune',
  pincode: '411001',
  state: 'Maharashtra',
  occasion: 'Personal celebration',
  whoFor: 'A gift for someone',
  timeline: 'As soon as possible',
};
check(
  'gift needs an address',
  (
    await call('/orders', {
      method: 'POST',
      token: buyer,
      body: {serviceSlug: 'giftox-diwali-collection', intake: {...gift, address: ''}},
    })
  ).status === 400,
);
const go = (
  await call('/orders', {
    method: 'POST',
    token: buyer,
    body: {serviceSlug: 'giftox-diwali-collection', quantity: 2, ref: partner.code.toLowerCase(), intake: gift},
  })
).data;
check('gift order with referral', go?.amount === 399800 && go.ref === partner.code, go);
const own = (
  await call('/orders', {
    method: 'POST',
    token: user,
    body: {serviceSlug: 'giftox-welcome-kit', ref: partner.code, intake: gift},
  })
).data;
check('own code is ignored', own && !own.ref);
const pm = (await call('/orders/partner/me', {token: user})).data;
check(
  'partner sees referred order without customer data',
  pm?.orders.length === 1 && !JSON.stringify(pm).includes('9876500000') && !JSON.stringify(pm).includes('@'),
  pm,
);

// Plans: made in admin; the free plan's rate, then a paid plan bought from the wallet, decide the commission.
const planBody = {features: ['Your own link'], recommended: false, active: true, sort: 0};
check(
  'staff cannot make plans',
  (
    await call('/orders/staff/partner-plans', {
      method: 'POST',
      token: staffToken,
      body: {...planBody, name: 'X', price: 0, months: 0, commissionPct: 5},
    })
  ).status === 403,
);
check(
  'a paid plan needs months',
  (
    await call('/orders/staff/partner-plans', {
      method: 'POST',
      token: boss,
      body: {...planBody, name: 'Bad', price: 999, months: 0, commissionPct: 10},
    })
  ).status === 400,
);
const freeP = (
  await call('/orders/staff/partner-plans', {
    method: 'POST',
    token: boss,
    body: {...planBody, name: 'Free', price: 0, months: 0, commissionPct: 5},
  })
).data;
const proP = (
  await call('/orders/staff/partner-plans', {
    method: 'POST',
    token: boss,
    body: {...planBody, name: 'Pro', price: 999, months: 12, commissionPct: 15, recommended: true, sort: 1},
  })
).data;
check('plans are public', (await call('/orders/partner-plans')).data?.length >= 2);
check(
  'a new partner is on the free plan',
  (await call('/orders/partner/me', {token: user})).data?.plan?.name === 'Free',
);
const completeReferred = async () => {
  const ro = (
    await call('/orders', {
      method: 'POST',
      token: buyer,
      body: {serviceSlug: 'giftox-welcome-kit', ref: partner.code, intake: gift},
    })
  ).data;
  await call('/wallet/topup', {method: 'POST', token: buyer, body: {amount: ro.amount / 100}});
  await call(`/orders/${ro._id}/pay/wallet`, {method: 'POST', token: buyer});
  await call(`/orders/staff/${ro._id}`, {method: 'PATCH', token: boss, body: {status: 'in_progress', note: ''}});
  const fin = (
    await call(`/orders/staff/${ro._id}`, {method: 'PATCH', token: boss, body: {status: 'completed', note: ''}})
  ).data;
  return {ro, fin};
};
{
  let before = (await call('/wallet', {token: user})).data.balance;
  const {ro, fin} = await completeReferred();
  const due = Math.floor((ro.amount * 5) / 100);
  check(
    'free plan rate fixed on completion',
    fin?.commission?.amount === due && fin.commission.pct === 5,
    fin?.commission,
  );
  const after = (await call('/wallet', {token: user})).data.balance;
  check('commission lands in the partner wallet', after - before === due, {before, after, due});
  const again = (await call('/orders/staff/partners/pay-owed', {method: 'POST', token: boss})).data;
  check(
    'nothing owed, nothing paid twice',
    again?.paid === 0 && (await call('/wallet', {token: user})).data.balance === after,
    again,
  );
  const row = (await call('/orders/staff/partners', {token: boss})).data?.find((p) => p.code === partner.code);
  check('admin sees commission paid', row?.earned === due && row.owed === 0, row);
  check(
    'a customer cannot send commission',
    (await call('/orders/staff/partners/pay-owed', {method: 'POST', token: buyer})).status === 403,
  );
  const mine = (await call('/orders/partner/me', {token: user})).data?.orders.find((x) => x._id === ro._id);
  check('partner sees the commission', mine?.commission?.paid === true && mine.commission.amount === due, mine);
}
// Blue Dart shipments (the stand-in under /bluedart): a paid Giftox box ships by itself, the team follows it.
{
  const settings = (await call('/orders/staff/shipping/settings', {token: boss})).data;
  check(
    'shipping settings list every Giftox product by themselves',
    settings?.settings.auto === true && settings.services.some((x) => x.slug === 'giftox-welcome-kit'),
    settings,
  );
  check(
    'a product is edited, never added here',
    (
      await call('/orders/staff/shipping/services/not-a-box', {
        method: 'PUT',
        token: boss,
        body: {autoShip: true, weightKg: 1, lengthCm: 10, breadthCm: 10, heightCm: 10},
      })
    ).status === 404,
  );
  await call('/orders/staff/shipping/services/giftox-welcome-kit', {
    method: 'PUT',
    token: boss,
    body: {autoShip: true, weightKg: 1.5, lengthCm: 30, breadthCm: 25, heightCm: 12},
  });
  const payBox = async (intake) => {
    const o = (await call('/orders', {method: 'POST', token: buyer, body: {serviceSlug: 'giftox-welcome-kit', intake}}))
      .data;
    await call('/wallet/topup', {method: 'POST', token: buyer, body: {amount: o.amount / 100}});
    await call(`/orders/${o._id}/pay/wallet`, {method: 'POST', token: buyer});
    return o;
  };
  // The parcel is made in the background after payment (the address check can take a moment).
  const parcelOf = async (orderNo) => {
    for (let i = 0; i < 40; i++) {
      const found = (await call(`/orders/staff/shipments?q=${orderNo}`, {token: boss})).data?.items[0];
      if (found && (found.awb || found.review?.length)) return found;
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  };
  check('a customer cannot see parcels', (await call('/orders/staff/shipments', {token: buyer})).status === 403);
  const box = await payBox(gift);
  const parcel = await parcelOf(box.orderNo);
  check(
    'paying makes and books the parcel by itself',
    parcel?.auto === true && /^\d{11}$/.test(parcel.awb ?? '') && parcel.status === 'booked' && parcel.weightKg === 1.5,
    parcel,
  );
  const boxAfter = (await call(`/orders/${box._id}`, {token: buyer})).data;
  check(
    'the order shows the waybill',
    boxAfter?.fulfilment?.courier === 'Blue Dart' && boxAfter.fulfilment.tracking === parcel?.awb,
    boxAfter?.fulfilment,
  );
  const swept = (await call('/orders/staff/shipping/sweep', {method: 'POST', token: boss})).data;
  check(
    'the sweep never makes a second parcel',
    (await call(`/orders/staff/shipments?q=${box.orderNo}`, {token: boss})).data?.items.length === 1,
    swept,
  );
  const print = (await call(`/orders/staff/shipments/${parcel?._id}`, {token: boss})).data;
  check(
    'the label and invoice have the order and pickup address',
    print?.order.orderNo === box.orderNo && print.order.amount === box.amount && print.shipper,
    print,
  );

  const bulk = (await call(`/orders/staff/shipments/print?ids=${parcel?._id},nope,${parcel?._id}`, {token: boss})).data;
  check('several parcels print in one go, bad ids skipped', bulk?.length === 2 && bulk[0].order, bulk);
  await call('/orders/staff/shipments/printed', {method: 'POST', token: boss, body: {ids: [parcel?._id]}});
  check(
    'a printed label is marked',
    (await call(`/orders/staff/shipments?q=${box.orderNo}`, {token: boss})).data?.items[0].printedAt,
  );

  // An address the check doubts waits for the team (lib/shipments.test.js covers the check; the AI is off here).
  check(
    'Needs a look lists parcels waiting for the team',
    Array.isArray((await call('/orders/staff/shipments?review=1', {token: boss})).data?.items),
  );

  // Shipping by hand only: a paid order makes no parcel.
  await call('/orders/staff/shipping/settings', {method: 'PUT', token: boss, body: {auto: false}});
  const manual = await payBox(gift);
  await new Promise((r) => setTimeout(r, 1500));
  check(
    'with automatic shipping off, no parcel',
    (await call(`/orders/staff/shipments?q=${manual.orderNo}`, {token: boss})).data?.items.length === 0,
  );
  await call('/orders/staff/shipping/settings', {method: 'PUT', token: boss, body: {auto: true}});
  const to = {name: 'Ravi', address: '12 MG Road, Pune', pincode: '411001', mobile: '9876500000'};
  check(
    'a parcel of its own needs to say what is inside',
    (await call('/orders/staff/shipments', {method: 'POST', token: boss, body: {to, weightKg: 0.5}})).status === 409,
  );
  const own = (
    await call('/orders/staff/shipments', {
      method: 'POST',
      token: boss,
      body: {purpose: 'Signed documents', to, weightKg: 0.3},
    })
  ).data;
  check('a parcel of its own books by hand', /^\d{11}$/.test(own?.awb ?? '') && !own.orderId, own);

  const tracked = (await call(`/orders/staff/shipments/${parcel?._id}/track`, {method: 'POST', token: boss})).data;
  check('tracking reads the scans', tracked?.status === 'in-transit' && tracked.scans.length === 1, tracked);
  await fetch(`${DIGIO}/__test/bluedart/${parcel?.awb}`, {
    method: 'POST',
    body: JSON.stringify({type: 'DL', status: 'Shipment delivered'}),
  });
  const delivered = (await call(`/orders/staff/shipments/${parcel?._id}/track`, {method: 'POST', token: boss})).data;
  check('delivered', delivered?.status === 'delivered' && delivered.said === 'Shipment delivered', delivered);
  // Notices are sent in the background: wait for the last one.
  for (let i = 0; i < 40; i++) {
    const items = (await call('/auth/me/notices', {token: buyer})).data?.items ?? [];
    if (items.some((n) => n.big === 'Delivered')) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const bell = (await call('/auth/me/notices', {token: buyer})).data;
  check(
    'the customer hears each change in their bell',
    ['Booked with Blue Dart', 'Delivered'].every((b) => bell?.items.some((n) => n.big === b)) && bell.unread >= 2,
    bell,
  );
  const listed = (await call(`/orders/staff/shipments?q=${parcel?.awb}`, {token: boss})).data;
  check('the admin list finds it by waybill', listed?.items.length === 1 && listed.on === true, listed);
  check(
    'a delivered parcel cannot be cancelled',
    (await call(`/orders/staff/shipments/${parcel?._id}/cancel`, {method: 'POST', token: boss})).status === 409,
  );
}
// Invoices: issued by themselves when an order is paid, GST from admin's settings, a credit note on cancelling.
{
  check('a customer cannot open invoices', (await call('/orders/staff/invoices', {token: buyer})).status === 403);
  check(
    'a GSTIN is checked',
    (await call('/auth/me/billing', {method: 'PUT', token: buyer, body: {gstin: 'NOT-A-GSTIN'}})).status === 400,
  );
  const billing = (
    await call('/auth/me/billing', {
      method: 'PUT',
      token: buyer,
      body: {name: 'Acme Traders', gstin: '27ABCDE1234F1Z5', address: '1 Link Road, Mumbai', state: 'Maharashtra'},
    })
  ).data;
  check('billing details are kept', billing?.gstin === '27ABCDE1234F1Z5', billing);

  // Before the tax details are set, a paid order gets a plain invoice.
  const firstPaid = (await call('/orders', {token: buyer})).data?.find(
    (o) => o.payment?.method && o.product === 'giftox',
  );
  const plain = (await call(`/orders/${firstPaid?._id}/invoice`, {token: buyer})).data;
  check(
    'before the tax details, invoices are plain',
    plain?.kind === 'plain' &&
      /^PIR\/\d\d-\d\d\/\d{5}$/.test(plain.invoiceNo) &&
      plain.amounts.total === firstPaid.amount,
    plain,
  );

  await call('/orders/staff/invoices/settings', {
    method: 'PUT',
    token: boss,
    body: {address: 'Registered office, Lucknow, Uttar Pradesh', prefix: 'PIR', note: 'Thank you.'},
  });
  check(
    'a product is edited, never added',
    (
      await call('/orders/staff/invoices/settings/products/not-a-product', {
        method: 'PUT',
        token: boss,
        body: {code: '998213', rate: 18},
      })
    ).status === 404,
  );
  check(
    'a GST rate must be a real one',
    (
      await call('/orders/staff/invoices/settings/products/legal', {
        method: 'PUT',
        token: boss,
        body: {code: '998213', rate: 17},
      })
    ).status === 400,
  );
  const products = (
    await call('/orders/staff/invoices/settings/products/legal', {
      method: 'PUT',
      token: boss,
      body: {code: '998213', rate: 18},
    })
  ).data;
  check('tax details for Legal', products?.find((p) => p.product === 'legal')?.rate === 18, products);

  const legal = (await call('/orders', {method: 'POST', token: buyer, body: {serviceSlug: 'gst-registration', intake}}))
    .data;
  await call('/wallet/topup', {method: 'POST', token: buyer, body: {amount: legal.amount / 100}});
  await call(`/orders/${legal._id}/pay/wallet`, {method: 'POST', token: buyer});
  const inv = (await call(`/orders/${legal._id}/invoice`, {token: buyer})).data;
  check(
    'a paid order has a tax invoice, IGST to a buyer in another state',
    inv?.kind === 'tax' &&
      inv.placeOfSupply.state === 'Maharashtra' &&
      inv.buyer.gstin === '27ABCDE1234F1Z5' &&
      inv.amounts.igst > 0 &&
      inv.amounts.cgst === 0 &&
      inv.amounts.taxable + inv.amounts.igst === legal.amount &&
      inv.line.code === '998213' &&
      /^Rupees /.test(inv.words),
    inv,
  );
  check(
    'someone else cannot read it',
    (await call(`/orders/${legal._id}/invoice`, {token: await login(`z${Date.now()}@example.com`)})).status === 404,
  );
  const again = (await call(`/orders/${legal._id}/invoice`, {token: buyer})).data;
  check('one invoice per order', again?.invoiceNo === inv?.invoiceNo);
  check(
    'the order carries its invoice number',
    (await call(`/orders/${legal._id}`, {token: buyer})).data?.invoiceNo === inv?.invoiceNo,
  );

  const month = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7);
  const listed = (
    await call(`/orders/staff/invoices?month=${month}&q=${encodeURIComponent(inv?.invoiceNo)}`, {token: boss})
  ).data;
  check(
    'admin finds it, with GST totals',
    listed?.items.length === 1 && listed.totals.igst === inv?.amounts.igst,
    listed,
  );
  const csv = await fetch(`${B}/orders/staff/invoices/export?month=${month}`, {
    headers: {authorization: `Bearer ${boss}`},
  });
  const text = await csv.text();
  check(
    'the month exports as CSV',
    csv.headers.get('content-type')?.startsWith('text/csv') &&
      text.includes(inv?.invoiceNo) &&
      text.startsWith('Invoice no'),
    text.slice(0, 200),
  );
  const printed = (await call(`/orders/staff/invoices/print?ids=${inv?._id},bad`, {token: boss})).data;
  check('invoices print in one go', printed?.length === 1);

  await call(`/orders/staff/${legal._id}`, {
    method: 'PATCH',
    token: boss,
    body: {status: 'cancelled', note: 'Asked to cancel'},
  });
  const cn = (await call(`/orders/${legal._id}/invoice`, {token: buyer})).data;
  check(
    'cancelling a paid order adds a credit note',
    cn?.status === 'cancelled' && /^CN\/\d\d-\d\d\/\d{5}$/.test(cn.creditNote?.no ?? ''),
    cn,
  );
  check(
    'a credit note takes it out of the GST totals',
    (
      await call(`/orders/staff/invoices?month=${month}&q=${encodeURIComponent(inv?.invoiceNo)}&status=issued`, {
        token: boss,
      })
    ).data?.items.length === 0,
  );
  const swept = (await call('/orders/staff/invoices/sweep', {method: 'POST', token: boss})).data;
  check('the sweep issues none twice', typeof swept?.made === 'number', swept);
}
{
  // Two buys at once, the way a double click sends them: one charge, one plan.
  check(
    'the free plan is not bought',
    (await call('/orders/partner/plan', {method: 'POST', token: user, body: {planId: freeP._id}})).error?.code ===
      'FREE_PLAN',
  );
  await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 999}});
  const start = (await call('/wallet', {token: user})).data.balance;
  const buys = await Promise.all(
    [1, 2].map(() => call('/orders/partner/plan', {method: 'POST', token: user, body: {planId: proP._id}})),
  );
  check(
    'buy a paid plan',
    buys.every((b) => b.data?.plan?.name === 'Pro'),
    buys.map((b) => b.error),
  );
  check('a double click pays once', start - (await call('/wallet', {token: user})).data.balance === 99900);
  const {ro, fin} = await completeReferred();
  check('paid plan rate', fin?.commission?.pct === 15 && fin.commission.amount === Math.floor((ro.amount * 15) / 100));
  await call(`/orders/staff/partner-plans/${proP._id}`, {
    method: 'PATCH',
    token: boss,
    body: {...planBody, name: 'Pro', price: 999, months: 12, commissionPct: 20, recommended: true, sort: 1},
  });
  check(
    'a bought plan keeps its rate',
    (await call('/orders/partner/me', {token: user})).data?.plan?.commissionPct === 15,
  );
  check(
    'admin lists the plan',
    (await call('/orders/staff/partners', {token: boss})).data?.find((p) => p.code === partner.code)?.plan?.name ===
      'Pro',
  );
}
await call(`/orders/staff/partner-plans/${proP._id}`, {
  method: 'PATCH',
  token: boss,
  body: {...planBody, name: 'Pro', price: 999, months: 12, commissionPct: 20, active: false},
});
check('a retired plan is not offered', !(await call('/orders/partner-plans')).data?.some((p) => p._id === proP._id));

// Pirento One selling: a client opened through a link stays with the first member; quizzes before booking; a booking
// lands unpaid in the client's account; the PAN for TDS; the team's settings, leaderboard and TDS report.
const ORDERS = process.env.ORDERS_URL ?? 'http://127.0.0.1:4004';
const runOne = (daysAhead) =>
  fetch(ORDERS + '/internal/one/run', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-internal-key': process.env.INTERNAL_KEY ?? 'dev-only-internal-key',
    },
    body: JSON.stringify({at: new Date(Date.now() + daysAhead * 86_400_000).toISOString()}),
  }).then((r) => r.json());
const oneClient = await login(`client${Date.now()}@example.com`);
{
  const claim = (tok, code) => call('/orders/one/claim', {method: 'POST', token: tok, body: {code}});
  check('a link makes a client', (await claim(oneClient, partner.code)).data?.linked === true);
  check('another code cannot take them during the year', (await claim(oneClient, 'P000000')).data?.linked === false);
  check('a member is never their own client', (await claim(user, partner.code)).data?.linked === false);
  const me = (await call('/orders/partner/me', {token: user})).data;
  check(
    'the member counts their clients',
    (me?.clients?.link ?? 0) >= 1 && (me?.clients?.order ?? 0) >= 1,
    me?.clients,
  );
  check(
    'every line has a rate, Pirento Capital none',
    me?.rates?.find((r) => r.key === 'giftox')?.pct === 15 && !me.rates.some((r) => r.product === 'capital'),
    me?.rates,
  );

  const booking = {
    serviceSlug: 'giftox-welcome-kit',
    name: 'Asha Client',
    email: `booked${Date.now()}@example.com`,
    intake: gift,
    consent: true,
  };
  const book = (body) => call('/orders/partner/book', {method: 'POST', token: user, body});
  check('booking waits for the product quiz', (await book(booking)).error?.code === 'TRAINING');
  const list = (await call('/orders/partner/training', {token: user})).data ?? [];
  check(
    'quizzes come without answers',
    list.some((q) => q.slug === 'giftox') && !JSON.stringify(list).includes('"answer"'),
    list,
  );
  const quiz = quizOf('giftox');
  const take = (answers) => call('/orders/partner/training/giftox', {method: 'POST', token: user, body: {answers}});
  check(
    'a wrong answer does not pass',
    (await take(quiz.questions.map((q) => (q.answer + 1) % q.options.length))).data?.passed === false,
  );
  check('the right answers pass', (await take(quiz.questions.map((q) => q.answer))).data?.passed === true);
  check('booking needs the client’s agreement', (await book({...booking, consent: false})).status === 400);
  const self = (await call('/auth/me', {token: user})).data?.email;
  check('a member cannot book for themselves', (await book({...booking, email: self})).status === 400);
  const booked = (await book(booking)).data;
  check('the member books for a client', booked?.orderNo > 0 && booked.amount > 0, booked);
  const row = (await call('/orders/partner/me', {token: user})).data?.orders.find((o) => o.orderNo === booked?.orderNo);
  check('the booking carries the member code, unpaid', row?.status === 'pending_payment' && row.bookedBy?.partner, row);

  check(
    'a PAN is checked',
    (await call('/orders/partner/pan', {method: 'PUT', token: user, body: {name: 'Test User', pan: 'ABC123'}}))
      .status === 400,
  );
  const pan = (
    await call('/orders/partner/pan', {method: 'PUT', token: user, body: {name: 'Test User', pan: 'abcde1234f'}})
  ).data;
  check('the PAN is kept, shown by its last four', pan?.last4 === '234F', pan);
  check(
    'the PAN never comes back whole',
    !JSON.stringify((await call('/orders/partner/me', {token: user})).data).includes('ABCDE1234F'),
  );

  check(
    'only finance changes Pirento One settings',
    (await call('/orders/staff/one/settings', {method: 'PUT', token: staffToken, body: {}})).status === 403,
  );
  const board = (await call('/orders/staff/one/leaderboard', {token: boss})).data;
  check(
    'the leaderboard lists the member with clients and the PAN',
    board?.rows.some((r) => r.code === partner.code && r.clients >= 2 && r.pan && r.trained >= 1),
    board,
  );
}

// ── Admin: coupons ──────────────────────────────────────────────────────
const code = `E2E${Date.now().toString().slice(-6)}`;
check(
  'support cannot make codes',
  (await call('/orders/staff/coupons', {method: 'POST', token: supToken, body: {code, kind: 'percent', value: 10}}))
    .status === 403,
);
const cp = (
  await call('/orders/staff/coupons', {
    method: 'POST',
    token: boss,
    body: {code, kind: 'percent', value: 10, product: 'giftox', maxUses: 1},
  })
).data;
check('create code', cp?.code === code, cp);
check(
  'code preview',
  (await call(`/orders/coupons/${code.toLowerCase()}?service=giftox-welcome-kit`, {token: user})).data?.discount ===
    14990,
);
check(
  'code refuses other products',
  (await call(`/orders/coupons/${code}?service=gst-registration`, {token: user})).error?.code === 'COUPON',
);
const disc = (
  await call('/orders', {
    method: 'POST',
    token: user,
    body: {serviceSlug: 'giftox-welcome-kit', coupon: code, intake: gift},
  })
).data;
check('order with code is priced by the server', disc?.amount === 134910 && disc.discount === 14990, disc);
// A code counts only when an order is paid, so a second unpaid order with a one-use code still goes through.
const disc2 = await call('/orders', {
  method: 'POST',
  token: user,
  body: {serviceSlug: 'giftox-welcome-kit', coupon: code, intake: gift},
});
check('an unpaid order leaves a one-use code free', disc2.status === 201, disc2);
await call(`/orders/${disc2.data?._id}/cancel`, {method: 'POST', token: user});
await call(`/orders/staff/coupons/${cp._id}`, {method: 'PATCH', token: boss, body: {active: false}});
check(
  'orders placed with the code',
  (await call(`/orders/staff/coupons/${cp._id}/orders`, {token: boss})).data?.length === 2,
);

// ── Admin: order assign, note, product scope ────────────────────────────
const me2 = (await call('/auth/me', {token: staffToken})).data;
check(
  'staff cannot assign to someone else',
  (
    await call(`/orders/staff/${disc._id}/assign`, {
      method: 'PATCH',
      token: staffToken,
      body: {assignee: {id: bossId, email: 'boss@example.com'}},
    })
  ).status === 409,
);
const took = (
  await call(`/orders/staff/${disc._id}/assign`, {
    method: 'PATCH',
    token: staffToken,
    body: {assignee: {id: me2._id, email: me2.email}},
  })
).data;
check('take an order', took?.assignee?.id === me2._id);
const noted = (
  await call(`/orders/staff/${disc._id}/message`, {method: 'POST', token: staffToken, body: {note: 'Box packed'}})
).data;
check(
  'team message without status change',
  noted?.status === 'pending_payment' &&
    noted.messages.at(-1).from === 'team' &&
    noted.messages.at(-1).body === 'Box packed',
);
check(
  'customer sees the message',
  (await call(`/orders/${disc._id}`, {token: user})).data?.messages.at(-1).body === 'Box packed',
);
const replied = (
  await call(`/orders/${disc._id}/messages`, {method: 'POST', token: user, body: {body: 'Thank you, please gift wrap'}})
).data;
check('customer writes back', replied?.messages.at(-1).from === 'customer');
check(
  'only the owner writes as the customer',
  (await call(`/orders/${disc._id}/messages`, {method: 'POST', token: staffToken, body: {body: 'Hello'}})).status ===
    404,
);

// ── Documents on an order ───────────────────────────────────────────────
const uploadDoc = (token, name, text) =>
  fetch(`${B}/orders/${disc._id}/files`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/octet-stream',
      'x-file-name': encodeURIComponent(name),
      'x-file-type': 'text/plain',
    },
    body: text,
  }).then(async (r) => ({status: r.status, ...(await r.json())}));
const mineFile = await uploadDoc(user, 'PAN card.txt', 'my pan');
check('customer adds a document', mineFile.status === 201 && mineFile.data.from === 'customer', mineFile);
const teamFile = await uploadDoc(staffToken, 'Filed form.txt', 'done');
check('team sends a document', teamFile.status === 201 && teamFile.data.from === 'team', teamFile);
const listed = (await call(`/orders/${disc._id}/files`, {token: user})).data;
check('both sides see both documents', listed?.length === 2 && !('data' in listed[0]));
const got = await fetch(`${B}/orders/${disc._id}/files/${teamFile.data._id}`, {
  headers: {authorization: `Bearer ${user}`},
});
check(
  'download comes back decrypted, as an attachment',
  (await got.text()) === 'done' && got.headers.get('content-disposition')?.startsWith('attachment'),
);
check(
  "a customer cannot remove the team's document",
  (await call(`/orders/${disc._id}/files/${teamFile.data._id}`, {method: 'DELETE', token: user})).status === 403,
);
const otherUser = await login(`docs${Date.now()}@example.com`);
check(
  "nobody else sees an order's documents",
  (await call(`/orders/${disc._id}/files`, {token: otherUser})).status === 404 &&
    (await uploadDoc(otherUser, 'x.txt', 'x')).status === 404,
);
const docCheck = (token) => call(`/orders/${disc._id}/files/check`, {method: 'POST', token});
check('the AI check needs a PDF or photo', (await docCheck(user)).status === 400);
const photoUp = await fetch(`${B}/orders/${disc._id}/files`, {
  method: 'POST',
  headers: {
    authorization: `Bearer ${user}`,
    'content-type': 'application/octet-stream',
    'x-file-name': 'pan.png',
    'x-file-type': 'image/png',
  },
  body: Buffer.from('not really a png'),
});
check('a photo is added', photoUp.status === 201);
check('the AI document check is for the customer only', (await docCheck(staffToken)).status === 403);
check('the AI document check waits for the AI key', (await docCheck(user)).status === 503);
// Pirento Legal AI: ownership and roles are checked before the AI (which is off here) is asked.
const assist = (kind, body, token = user) => call(`/ai/assist/${kind}`, {method: 'POST', token, body});
check(
  'AI intake needs a real service',
  (await assist('intake', {serviceSlug: 'no-such-service', turns: []})).status === 404,
);
check(
  'AI intake waits for the key',
  (await assist('intake', {serviceSlug: 'gst-registration', turns: []})).status === 503,
);
check(
  "nobody asks the AI about someone else's order",
  (await assist('orderStatus', {orderId: disc._id}, otherUser)).status === 404,
);
check(
  'the order AI waits for the key',
  (await assist('orderAsk', {orderId: disc._id, question: 'When is it done?'})).status === 503,
);
check('company dates need a business type', (await assist('companyCompliance', {entity: 'Club'})).status === 400);
const staffAi = (kind, body, token) => call(`/orders/staff/${disc._id}/ai/${kind}`, {method: 'POST', token, body});
check('order AI tools are for the team', (await staffAi('orderSummary', {}, user)).status === 403);
check('an unknown order AI tool is not found', (await staffAi('nope', {}, boss)).status === 404);
check(
  'reading details needs a real document',
  (await staffAi('extract', {fileId: '000000000000000000000000'}, boss)).status === 404,
);
check('the team AI waits for the key', (await staffAi('orderSummary', {}, boss)).status === 503);
check('my documents across orders', (await call('/orders/files/mine', {token: user})).data?.length >= 3);
check(
  'team list',
  (await call('/auth/admin/team', {token: staffToken})).data?.some((m) => m._id === me2._id),
);
check('workload', typeof (await call('/orders/staff/workload', {token: boss})).data?.unassigned === 'number');
await call(`/auth/admin/users/${me2._id}/products`, {method: 'PATCH', token: boss, body: {products: ['legal']}});
const scopedToken = (await loginWithCookie(me2.email)).token;
check(
  'scoped staff do not see other products',
  (await call(`/orders/${disc._id}`, {token: scopedToken})).status === 404,
);
check(
  'scoped queue only has their products',
  ((await call('/orders/staff/queue?status=pending_payment', {token: scopedToken})).data ?? [1]).every(
    (o) => o.product === 'legal',
  ),
);
await call(`/auth/admin/users/${me2._id}/products`, {method: 'PATCH', token: boss, body: {products: []}});

// ── Admin: tickets ──────────────────────────────────────────────────────
// One support desk: a ticket says which product it came from, and a made-up product is refused.
const fromLegal = (
  await call('/support', {
    method: 'POST',
    token: user,
    body: {subject: 'About my GST order', message: 'When will it be done?', product: 'legal'},
  })
).data;
check('a ticket keeps the product it came from', fromLegal?.product === 'legal');
check(
  'an unknown product is refused',
  (
    await call('/support', {
      method: 'POST',
      token: user,
      body: {subject: 'Hello', message: 'Hi there', product: 'mars'},
    })
  ).status === 400,
);
const tk = (
  await call('/support', {method: 'POST', token: user, body: {subject: 'Capital waitlist', message: 'A shop loan'}})
).data;
const urgent = (
  await call('/support', {
    method: 'POST',
    token: user,
    body: {subject: 'Cannot sign in', message: 'Codes do not arrive', priority: 'high'},
  })
).data;
check('a ticket keeps its priority', urgent?.priority === 'high' && tk?.priority === 'medium');
const openQueue = (await call('/support/staff/queue?status=open', {token: boss})).data ?? [];
check(
  'high priority comes first in the queue',
  openQueue.findIndex((t) => t._id === urgent?._id) < openQueue.findIndex((t) => t._id === tk?._id),
);
const legalTickets = (await call('/support/staff/queue?status=open&product=legal', {token: boss})).data ?? [];
check('tickets filter by product', legalTickets.length > 0 && legalTickets.every((t) => t.product === 'legal'));
check(
  'account tickets filter',
  ((await call('/support/staff/queue?status=open&product=none', {token: boss})).data ?? [{product: 'x'}]).every(
    (t) => !t.product,
  ),
);
const legalOrders = (await call('/orders/staff/queue?status=pending_payment&product=legal', {token: boss})).data;
check('orders filter by product', Array.isArray(legalOrders) && legalOrders.every((o) => o.product === 'legal'));
const byNumber = (await call(`/support/staff/queue?q=${urgent?.ticketNo}`, {token: boss})).data ?? [];
check('find a ticket by number', byNumber.length === 1 && byNumber[0]._id === urgent?._id);
check(
  'find tickets by subject words',
  ((await call('/support/staff/queue?q=cannot%20sign', {token: boss})).data ?? []).some((t) => t._id === urgent?._id),
);
check(
  'search is not a regex',
  (await call('/support/staff/queue?q=.*', {token: boss})).data?.every((t) => /\.\*/.test(t.subject + t.email)),
);
const supAgain = (await loginWithCookie(supUser.email)).token;
const supMe = (await call('/auth/me', {token: supAgain})).data;
const withNote = (
  await call(`/support/${tk._id}/notes`, {method: 'POST', token: boss, body: {body: 'Call back Monday'}})
).data;
check('team note', withNote?.notes?.at(-1)?.body === 'Call back Monday');
check('customer never sees notes', (await call(`/support/${tk._id}`, {token: user})).data?.notes === undefined);
check(
  'customer list hides notes too',
  ((await call('/support', {token: user})).data ?? []).every((t) => t.notes === undefined),
);
check(
  'customer cannot add notes',
  (await call(`/support/${tk._id}/notes`, {method: 'POST', token: user, body: {body: 'hi there'}})).status === 404,
);
const tAssigned = (
  await call(`/support/${tk._id}/assign`, {
    method: 'PATCH',
    token: supAgain,
    body: {assignee: {id: supMe._id, email: supMe.email}},
  })
).data;
check('take a ticket', tAssigned?.assignee?.email === supMe.email);
check(
  'mine filter',
  (await call('/support/staff/queue?mine=1&status=open', {token: supAgain})).data?.some((t) => t._id === tk._id),
);
check(
  'capital waitlist',
  (await call(`/support/staff/subject?q=${encodeURIComponent('Capital waitlist')}`, {token: boss})).data?.some(
    (t) => t._id === tk._id,
  ),
);

// ── Admin: wallet adjust and withdrawals ────────────────────────────────
const userMe = (await call('/auth/me', {token: user})).data;
check(
  'support cannot adjust',
  (
    await call('/wallet/staff/adjust', {
      method: 'POST',
      token: supAgain,
      body: {key: crypto.randomUUID(), userId: userMe._id, type: 'credit', amount: 5, reason: 'test'},
    })
  ).status === 403,
);
let before = (await call('/wallet', {token: user})).data.balance;
await call('/wallet/staff/adjust', {
  method: 'POST',
  token: boss,
  body: {key: crypto.randomUUID(), userId: userMe._id, type: 'credit', amount: 250, reason: 'Goodwill'},
});
check('adjust credits', (await call('/wallet', {token: user})).data.balance === before + 25000);
{
  // The same key twice moves money once; above the solo limit it waits for a second person.
  const key = crypto.randomUUID();
  const body = {userId: userMe._id, type: 'credit', amount: 1, reason: 'Twice', key};
  const was = (await call('/wallet', {token: user})).data.balance;
  await Promise.all([1, 2].map(() => call('/wallet/staff/adjust', {method: 'POST', token: boss, body})));
  check('an adjustment sent twice moves money once', (await call('/wallet', {token: user})).data.balance === was + 100);
  const big = await call('/wallet/staff/adjust', {
    method: 'POST',
    token: boss,
    body: {userId: userMe._id, type: 'credit', amount: 6000, reason: 'Large goodwill', key: crypto.randomUUID()},
  });
  check('a large adjustment waits', big.status === 202 && big.data?.pending === true, big);
  check('and moves nothing yet', (await call('/wallet', {token: user})).data.balance === was + 100);
  const waiting = (await call('/wallet/staff/adjustments?status=pending', {token: boss})).data?.items?.find(
    (a) => a.reason === 'Large goodwill',
  );
  const self = await call(`/wallet/staff/adjustments/${waiting?.id}`, {
    method: 'PATCH',
    token: boss,
    body: {decision: 'approve'},
  });
  check('the one who asked cannot approve it', self.error?.code === 'SAME_PERSON', self);
  const root0 = (await staffIn({staffId: 'root.admin', password: 'change-me-now-123'})).data.token;
  const fid = `fin${Date.now().toString().slice(-6)}`;
  await call('/auth/admin/staff', {
    method: 'POST',
    token: root0,
    body: {staffId: fid, email: `${fid}@example.com`, role: 'finance', password: 'first-pass-123'},
  });
  const fin = (await staffIn({staffId: fid, password: 'first-pass-123'})).data.token;
  const ok = await call(`/wallet/staff/adjustments/${waiting?.id}`, {
    method: 'PATCH',
    token: fin,
    body: {decision: 'approve'},
  });
  check('a second finance person approves it', ok.status === 200, ok);
  check('then the money moves', (await call('/wallet', {token: user})).data.balance === was + 100 + 600000);
  const again = await call(`/wallet/staff/adjustments/${waiting?.id}`, {
    method: 'PATCH',
    token: fin,
    body: {decision: 'approve'},
  });
  check('it is decided once', again.status === 404, again);
  before += 100 + 600000; // what this block added, so the withdrawal checks below still add up
}
check(
  'withdrawal needs a UPI ID',
  (await call('/wallet/withdrawals', {method: 'POST', token: user, body: {amount: 100, upi: 'nope'}})).status === 400,
);
const wd = (await call('/wallet/withdrawals', {method: 'POST', token: user, body: {amount: 150, upi: 'test@upi'}}))
  .data;
check(
  'withdrawal holds the money',
  wd?.status === 'requested' && (await call('/wallet', {token: user})).data.balance === before + 10000,
);
check(
  'one open withdrawal at a time',
  (await call('/wallet/withdrawals', {method: 'POST', token: user, body: {amount: 100, upi: 'test@upi'}})).status ===
    409,
);
check(
  'rejecting needs a reason',
  (await call(`/wallet/staff/withdrawals/${wd._id}`, {method: 'PATCH', token: boss, body: {decision: 'rejected'}}))
    .status === 400,
);
await call(`/wallet/staff/withdrawals/${wd._id}`, {
  method: 'PATCH',
  token: boss,
  body: {decision: 'rejected', reason: 'UPI ID inactive'},
});
check('rejected withdrawal comes back', (await call('/wallet', {token: user})).data.balance === before + 25000);
check(
  'decided once',
  (
    await call(`/wallet/staff/withdrawals/${wd._id}`, {
      method: 'PATCH',
      token: boss,
      body: {decision: 'paid', utr: 'X1'},
    })
  ).status === 409,
);
// Two clicks at once: the database lets only one request through, and only one amount is held.
const twin = await Promise.all(
  [1, 2].map(() => call('/wallet/withdrawals', {method: 'POST', token: user, body: {amount: 100, upi: 'test@upi'}})),
);
check(
  'a double click opens one withdrawal',
  twin.filter((r) => r.status === 201).length === 1 &&
    twin.filter((r) => r.status === 409).length === 1 &&
    (await call('/wallet', {token: user})).data.balance === before + 15000,
  twin.map((r) => r.status),
);
const wd2 = twin.find((r) => r.status === 201).data;
const paid = (
  await call(`/wallet/staff/withdrawals/${wd2._id}`, {
    method: 'PATCH',
    token: boss,
    body: {decision: 'paid', utr: 'UTR123'},
  })
).data;
check('paid withdrawal', paid?.status === 'paid' && paid.utr === 'UTR123');

// Card/UPI top-ups. The amount is the server's; the money lands once, whether the browser's callback or the
// webhook (or both, or twice) reports it.
if (RZP) {
  const rzpSign = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
  const rzpHook = (entity) => {
    const raw = JSON.stringify({event: 'payment.captured', payload: {payment: {entity}}});
    return fetch(B + '/wallet/topup/razorpay/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-razorpay-signature': rzpSign(process.env.RAZORPAY_WEBHOOK_SECRET, raw),
      },
      body: raw,
    }).then((r) => r.status);
  };
  const topper = await login(`top${Date.now()}@example.com`);
  const bal = async () => (await call('/wallet', {token: topper})).data.balance;
  check('card top-up is offered', Boolean((await call('/wallet/topup/config', {token: topper})).data?.razorpayKeyId));
  check(
    'a top-up under ₹1 is refused',
    (await call('/wallet/topup/razorpay', {method: 'POST', token: topper, body: {amount: 0.5}})).status === 400,
  );
  const opened = (await call('/wallet/topup/razorpay', {method: 'POST', token: topper, body: {amount: 250}})).data;
  check(
    'a top-up opens for the asked amount',
    opened?.amount === 25000 && /^order_/.test(opened.razorpayOrderId),
    opened,
  );
  const paid = {razorpay_order_id: opened?.razorpayOrderId, razorpay_payment_id: 'pay_top1'};
  const signed = {...paid, razorpay_signature: rzpSign(RZP, `${paid.razorpay_order_id}|${paid.razorpay_payment_id}`)};
  check(
    'a forged signature credits nothing',
    (
      await call('/wallet/topup/razorpay/verify', {
        method: 'POST',
        token: topper,
        body: {...paid, razorpay_signature: 'x'},
      })
    ).status === 400 && (await bal()) === 0,
  );
  check(
    "someone else's top-up cannot be claimed",
    (await call('/wallet/topup/razorpay/verify', {method: 'POST', token: user, body: signed})).status === 400,
  );
  const entity = {id: 'pay_top1', order_id: opened?.razorpayOrderId, amount: 25000};
  check(
    'a webhook for another amount is ignored',
    (await rzpHook({...entity, amount: 99})) === 200 && (await bal()) === 0,
  );
  const [cb1, cb2, h1, h2] = await Promise.all([
    call('/wallet/topup/razorpay/verify', {method: 'POST', token: topper, body: signed}),
    call('/wallet/topup/razorpay/verify', {method: 'POST', token: topper, body: signed}),
    rzpHook(entity),
    rzpHook(entity),
  ]);
  const credits = (await call('/wallet', {token: topper})).data.transactions.filter((t) => /card or UPI/.test(t.note));
  check(
    'callback and webhook together credit once',
    cb1.status === 200 &&
      cb2.status === 200 &&
      h1 === 200 &&
      h2 === 200 &&
      (await bal()) === 25000 &&
      credits.length === 1,
    {cb1: cb1.status, cb2: cb2.status, h1, h2, b: await bal(), n: credits.length},
  );
}

// Card/UPI refunds: a cancelled card order is refunded through Razorpay once, a failed refund can be sent again,
// and a payment that lands on a settled order is refunded by itself.
if (RZP) {
  const RX = process.env.RAZORPAY_URL;
  // Payment ids are unique in Razorpay; these are too, so a rerun against the same stand-in starts clean.
  const [card1, card2] = [1, 2].map((n) => `pay_card${n}_${Date.now()}`);
  const sign = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
  const refundsMade = async () => (await (await fetch(RX + '/__count')).json()).refunds;
  const payHook = (event, payload) => {
    const raw = JSON.stringify({event, payload});
    return fetch(B + '/orders/payments/razorpay/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-razorpay-signature': sign(process.env.RAZORPAY_WEBHOOK_SECRET, raw),
      },
      body: raw,
    }).then((r) => r.status);
  };
  const read = async (id) => (await call(`/orders/${id}`, {token: user})).data;
  const co = (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', intake}}))
    .data;
  const opened = (await call(`/orders/${co._id}/pay/razorpay`, {method: 'POST', token: user})).data;
  const pay = {razorpay_order_id: opened?.razorpayOrderId, razorpay_payment_id: card1};
  const paid = await call(`/orders/${co._id}/pay/razorpay/verify`, {
    method: 'POST',
    token: user,
    body: {...pay, razorpay_signature: sign(RZP, `${pay.razorpay_order_id}|${card1}`)},
  });
  check('a card payment pays the order', paid.data?.status === 'paid', paid);
  const before = await refundsMade();
  const cancel = () =>
    call(`/orders/staff/${co._id}`, {method: 'PATCH', token: boss, body: {status: 'cancelled', note: ''}});
  const clicks = await Promise.all([cancel(), cancel()]);
  let now = await read(co._id);
  check(
    'a cancelled card order is refunded once',
    clicks.some((r) => r.status === 200) &&
      now?.status === 'cancelled' &&
      now.payment.refunded &&
      /^rfnd_/.test(now.payment.refundId ?? '') &&
      (await refundsMade()) === before + 1 &&
      now.timeline.filter((t) => /card or UPI/.test(t.note ?? '')).length === 1,
    {clicks: clicks.map((r) => r.status), payment: now?.payment},
  );

  await fetch(RX + '/__unrefund', {method: 'POST', body: JSON.stringify({payment: card1})});
  await payHook('refund.failed', {
    refund: {entity: {id: now?.payment.refundId, payment_id: card1, status: 'failed'}},
  });
  now = await read(co._id);
  check(
    'a failed refund shows money owed again',
    now?.payment.refunded === false && now.payment.refundTries === 1,
    now?.payment,
  );
  const retry = await cancel();
  now = await read(co._id);
  check(
    'retry sends a fresh refund',
    retry.status === 200 && now?.payment.refunded && (await refundsMade()) === before + 2,
    {retry: retry.status, payment: now?.payment},
  );

  const extra = {id: card2, order_id: opened?.razorpayOrderId, amount: co.amount};
  await Promise.all([
    payHook('payment.captured', {payment: {entity: extra}}),
    payHook('payment.captured', {payment: {entity: extra}}),
  ]);
  now = await read(co._id);
  check(
    'a payment on a settled order is refunded by itself, once',
    now?.payment.extraRefunded?.length === 1 &&
      now.payment.extraRefunded[0] === card2 &&
      (await refundsMade()) === before + 3,
    now?.payment,
  );
}

// Withdrawals through RazorpayX. Runs when the stack points at a payout API (the local fake in tests):
// RAZORPAYX_URL, RAZORPAYX_WEBHOOK_SECRET set for both the stack and this script.
if (process.env.RAZORPAYX_WEBHOOK_SECRET) {
  const X = process.env.RAZORPAYX_URL;
  const balance = async () => (await call('/wallet', {token: user})).data.balance;
  const hook = (event, entity, secret = process.env.RAZORPAYX_WEBHOOK_SECRET) => {
    const raw = JSON.stringify({entity: 'event', event, contains: ['payout'], payload: {payout: {entity}}});
    const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    return fetch(B + '/wallet/payouts/razorpayx/webhook', {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-razorpay-signature': sig},
      body: raw,
    }).then((r) => r.status);
  };
  const ask = async (upi) =>
    (await call('/wallet/withdrawals', {method: 'POST', token: user, body: {amount: 100, upi}})).data;
  const payout = (id) => call(`/wallet/staff/withdrawals/${id}/payout`, {method: 'POST', token: boss});
  check('payouts are switched on', (await call('/wallet/staff/payouts/config', {token: boss})).data?.enabled === true);
  check('support cannot send payouts', (await call('/wallet/staff/payouts/config', {token: supAgain})).status === 403);

  // Sent once, however many clicks.
  await call('/wallet/staff/adjust', {
    method: 'POST',
    token: boss,
    body: {key: crypto.randomUUID(), userId: userMe._id, type: 'credit', amount: 1000, reason: 'Payout tests'},
  });
  const start = await balance();
  const p1 = await ask('asha@upi');
  const countBefore = (await (await fetch(X + '/__count')).json()).payouts;
  const clicks = await Promise.all([payout(p1._id), payout(p1._id)]);
  const sent = clicks.find((r) => r.status === 200)?.data;
  check(
    'two clicks send one payout',
    clicks.filter((r) => r.status === 200).length === 1 &&
      clicks.filter((r) => r.status === 409).length === 1 &&
      sent?.status === 'processing' &&
      sent.payout?.id &&
      (await (await fetch(X + '/__count')).json()).payouts === countBefore + 1,
    clicks.map((r) => r.status),
  );
  check(
    'a sending withdrawal still blocks a second one',
    (await call('/wallet/withdrawals', {method: 'POST', token: user, body: {amount: 100, upi: 'other@upi'}})).status ===
      409,
  );
  check(
    'check again changes nothing while processing',
    (await call(`/wallet/staff/withdrawals/${p1._id}/check`, {method: 'POST', token: boss})).data?.status ===
      'processing',
  );
  check(
    'an unsigned webhook is refused',
    (await hook('payout.processed', {id: sent?.payout?.id, status: 'processed'}, 'wrong')) === 400,
  );
  const processed = {id: sent?.payout?.id, status: 'processed', amount: 10000, utr: 'RZPX-UTR-1', reference_id: p1._id};
  check('a signed webhook is taken', (await hook('payout.processed', processed)) === 200);
  await hook('payout.processed', processed); // RazorpayX may send it twice
  const p1After = (await call('/wallet/withdrawals', {token: user})).data?.find((x) => x._id === p1._id);
  check(
    'processed webhook pays it, once',
    p1After?.status === 'paid' && p1After.utr === 'RZPX-UTR-1' && (await balance()) === start - 10000,
  );

  // A clear refusal: nothing was sent, so it goes back to finance, money still held.
  const p2 = await ask('refuse@upi');
  const refused = (await payout(p2._id)).data;
  check(
    'a refused payout goes back to "to pay"',
    refused?.status === 'requested' && /Invalid VPA/.test(refused.payout?.error ?? ''),
    refused,
  );
  await call(`/wallet/staff/withdrawals/${p2._id}`, {
    method: 'PATCH',
    token: boss,
    body: {decision: 'rejected', reason: 'UPI ID refused'},
  });
  check('then rejected by hand, the money returns', (await balance()) === start - 10000);

  // A reversal returns the money exactly once, even when two webhooks race.
  const p3 = await ask('ravi@upi');
  const p3sent = (await payout(p3._id)).data;
  const reversed = {
    id: p3sent?.payout?.id,
    status: 'reversed',
    amount: 10000,
    reference_id: p3._id,
    status_details: {description: 'Beneficiary bank down'},
  };
  await Promise.all([hook('payout.reversed', reversed), hook('payout.reversed', reversed)]);
  const p3After = (await call('/wallet/withdrawals', {token: user})).data?.find((x) => x._id === p3._id);
  check(
    'a reversed payout returns the money once',
    p3After?.status === 'rejected' && /bank down/.test(p3After.reason) && (await balance()) === start - 10000,
    {p3After, b: await balance()},
  );
  check(
    'a webhook for another amount is ignored',
    (await hook('payout.processed', {...processed, id: 'pout_x', amount: 1})) === 200,
  );

  // A lost webhook: "check again" reads the payout and finishes it.
  const p4 = await ask('meera@upi');
  const p4sent = (await payout(p4._id)).data;
  await fetch(X + '/__set', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({id: p4sent?.payout?.id, status: 'processed', utr: 'RZPX-UTR-4'}),
  });
  const p4After = (await call(`/wallet/staff/withdrawals/${p4._id}/check`, {method: 'POST', token: boss})).data;
  check(
    'check again settles a payout whose webhook never came',
    p4After?.status === 'paid' && p4After.utr === 'RZPX-UTR-4',
  );
}

// ── Admin: settings ─────────────────────────────────────────────────────
check(
  'banner link must be on-site',
  (
    await call('/catalog/staff/settings', {
      method: 'PATCH',
      token: boss,
      body: {banner: {on: true, text: 'Hi', link: 'https://evil.example'}, paused: []},
    })
  ).status === 400,
);
check(
  'staff cannot change settings',
  (
    await call('/catalog/staff/settings', {
      method: 'PATCH',
      token: staffToken,
      body: {banner: {on: false, text: '', link: ''}, paused: []},
    })
  ).status === 403,
);
await call('/catalog/staff/settings', {
  method: 'PATCH',
  token: boss,
  body: {banner: {on: true, text: 'Diwali boxes are here', link: '/giftox'}, paused: ['giftox']},
});
check('banner is public', (await call('/catalog/settings')).data?.banner.text === 'Diwali boxes are here');
check(
  'paused product takes no orders',
  (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'giftox-welcome-kit', intake: gift}})).error
    ?.code === 'PAUSED',
);
await call('/catalog/staff/settings', {
  method: 'PATCH',
  token: boss,
  body: {banner: {on: false, text: '', link: ''}, paused: []},
});

// ── Admin: openings and the internship pipeline ─────────────────────────
const op = (
  await call('/learning/staff/openings', {
    method: 'POST',
    token: boss,
    body: {
      title: 'Design intern',
      kind: 'internship',
      mode: 'remote',
      weeks: 8,
      description: 'Help design the Pirento sites for three months.',
    },
  })
).data;
check('post opening', Boolean(op?._id), op);
check(
  'openings are public',
  (await call('/learning/openings')).data?.some((o) => o._id === op._id),
);
const applyBody = {fullName: 'Asha Verma', note: 'I design', links: 'https://example.com/asha'};
check(
  'apply needs a resume',
  (await call(`/learning/openings/${op._id}/apply`, {method: 'POST', token: user, body: applyBody})).status === 400,
);
const sendResume = (name) =>
  fetch(`${B}/learning/resume`, {
    method: 'POST',
    headers: {authorization: `Bearer ${user}`, 'content-type': 'application/octet-stream', 'x-file-name': name},
    body: Buffer.from('%PDF-1.4 test resume'),
  });
check('resume must be PDF or Word', (await sendResume('cv.exe')).status === 400);
check('resume upload', (await sendResume('cv.pdf')).status === 200);
check(
  'apply',
  (await call(`/learning/openings/${op._id}/apply`, {method: 'POST', token: user, body: applyBody})).status === 201,
);
check(
  'apply once',
  (await call(`/learning/openings/${op._id}/apply`, {method: 'POST', token: user, body: applyBody})).status === 409,
);
const app = (await call(`/learning/staff/applications?openingId=${op._id}`, {token: boss})).data?.[0];
check('staff queue lists the applicant with a resume', app?.hasResume && app.opening?.title === 'Design intern', app);
const resumeBack = await fetch(`${B}/learning/staff/applications/${app._id}/resume`, {
  headers: {authorization: `Bearer ${boss}`},
});
check('staff download the resume', (await resumeBack.text()).startsWith('%PDF'));
const move = (to, extra = {}, base = '/learning/staff/applications', token = boss) =>
  call(`${base}/${app._id}/move`, {method: 'POST', token, body: {to, ...extra}});
check('cannot skip to completed', (await move('completed')).status === 409);
check('shortlist', (await move('shortlisted')).data?.status === 'shortlisted');
check('interview needs a time', (await move('interview')).status === 409);
check(
  'interview set',
  (
    await move('interview', {
      interview: {at: new Date(Date.now() + 86_400_000).toISOString(), link: 'https://meet.example.com/x'},
    })
  ).data?.status === 'interview',
);
check(
  'offer made',
  (await move('offered', {offer: {start: '2026-12-01', weeks: 8, stipend: '₹10,000 a month'}})).data?.status ===
    'offered',
);
check('the team cannot accept for them', (await move('accepted')).status === 400);
const answer = (accept) =>
  call(`/learning/applications/${app._id}/answer`, {method: 'POST', token: user, body: {accept}});
check('applicant accepts', (await answer(true)).data?.status === 'accepted');
check('an offer is answered once', (await answer(false)).status === 409);
check('completing needs approved tasks', (await move('completed')).status === 409);
const task = (
  await call(`/learning/staff/applications/${app._id}/tasks`, {
    method: 'POST',
    token: boss,
    body: {title: 'Design a landing page'},
  })
).data?.tasks?.[0];
check('task set', task?.status === 'open', task);
const review = (status) =>
  call(`/learning/staff/applications/${app._id}/tasks/${task._id}`, {method: 'PATCH', token: boss, body: {status}});
check('nothing to review before it is sent', (await review('approved')).status === 409);
const sendTask = (token) =>
  call(`/learning/applications/${app._id}/tasks/${task._id}`, {
    method: 'POST',
    token,
    body: {answer: 'Done', link: 'https://example.com/design'},
  });
check('only the intern sends their task', (await sendTask(boss)).status === 409);
check('intern sends the task', (await sendTask(user)).data?.tasks?.[0]?.status === 'submitted');
check('task approved', (await review('approved')).data?.tasks?.[0]?.status === 'approved');
const finished = (await move('completed')).data;
check(
  'internship completes with a certificate',
  finished?.status === 'completed' && /^PC-/.test(finished.certificateCode ?? ''),
  finished,
);
const ic = (await call(`/learning/verify/${finished.certificateCode}`)).data;
check(
  'internship certificate verifies',
  ic?.kind === 'internship' && ic.trackName === 'Design intern' && ic.fullName === 'Asha Verma' && ic.weeks === 8,
  ic,
);
check(
  'applicant sees it completed',
  (await call('/learning/applications/mine', {token: user})).data?.find((a) => a._id === app._id)?.status ===
    'completed',
);
await call(`/learning/staff/openings/${op._id}`, {method: 'PATCH', token: boss, body: {open: false}});
check('closed opening hidden', !(await call('/learning/openings')).data?.some((o) => o._id === op._id));

// ── Intern companies ────────────────────────────────────────────────────
const co = await login(`co${Date.now()}@example.com`);
check('company area needs approval', (await call('/learning/employer/openings', {token: co})).status === 403);
const coBody = {
  company: 'Acme Labs',
  website: 'https://acme.example.com',
  about: 'We build simple tools for small shops across India.',
  contactName: 'Meera Rao',
  phone: '9876512345',
};
check('company asks', (await call('/learning/employers', {method: 'POST', token: co, body: coBody})).status === 201);
check(
  'company asks once',
  (await call('/learning/employers', {method: 'POST', token: co, body: coBody})).status === 409,
);
check(
  'staff cannot run a company',
  (await call('/learning/employers', {method: 'POST', token: boss, body: coBody})).status === 403,
);
const acme = (await call('/learning/staff/employers?status=requested', {token: boss})).data?.find((e) =>
  e.email.startsWith('co'),
);
check(
  'staff approve the company',
  (await call(`/learning/staff/employers/${acme._id}`, {method: 'PATCH', token: boss, body: {status: 'approved'}})).data
    ?.status === 'approved',
);
const cop = (
  await call('/learning/employer/openings', {
    method: 'POST',
    token: co,
    body: {
      title: 'Support intern',
      kind: 'internship',
      mode: 'onsite',
      description: 'Answer shop owners and log what they need.',
    },
  })
).data;
check('company opening waits for review', cop?.open === false && cop.review === 'pending', cop);
check('not public before review', !(await call('/learning/openings')).data?.some((o) => o._id === cop._id));
check(
  'company cannot open it before review',
  (await call(`/learning/employer/openings/${cop._id}`, {method: 'PATCH', token: co, body: {open: true}})).status ===
    409,
);
await call(`/learning/staff/openings/${cop._id}`, {method: 'PATCH', token: boss, body: {review: 'approved'}});
check(
  'approved company opening is public',
  (await call('/learning/openings')).data?.find((o) => o._id === cop._id)?.company === 'Acme Labs',
);
const coPage = (await call(`/learning/companies/${acme._id}`)).data;
check(
  'the company has a public page with its open roles and no contact details',
  coPage?.company === 'Acme Labs' &&
    coPage.openings.some((o) => o._id === cop._id) &&
    !('phone' in coPage) &&
    !('email' in coPage),
  coPage,
);
await call(`/learning/openings/${cop._id}/apply`, {method: 'POST', token: user, body: applyBody});
const coApps = (await call('/learning/employer/applications', {token: co})).data;
check(
  'company sees only its applicants',
  coApps?.length === 1 && coApps[0].opening?.title === 'Support intern',
  coApps,
);
check(
  'company shortlists',
  (
    await call(`/learning/employer/applications/${coApps[0]._id}/move`, {
      method: 'POST',
      token: co,
      body: {to: 'shortlisted'},
    })
  ).data?.status === 'shortlisted',
);
check(
  'company cannot touch others',
  (await move('declined', {}, '/learning/employer/applications', co)).status === 404,
);
await call(`/learning/staff/employers/${acme._id}`, {method: 'PATCH', token: boss, body: {status: 'suspended'}});
check(
  'pausing a company closes its openings',
  !(await call('/learning/openings')).data?.some((o) => o._id === cop._id),
);
check('a paused company is locked out', (await call('/learning/employer/applications', {token: co})).status === 403);
check('a paused company has no public page', (await call(`/learning/companies/${acme._id}`)).status === 404);

// ── Intern courses: tracks, question bank, lessons ──────────────────────
const slug = `qa-${Date.now() % 1_000_000}`;
const trackBody = {name: 'QA testing', minutes: 20, passPercent: 50, questions: 3, active: true};
check(
  'customers cannot edit courses',
  (await call(`/learning/staff/courses/tracks/${slug}`, {method: 'PUT', token: user, body: trackBody})).status === 403,
);
await call(`/learning/staff/courses/tracks/${slug}`, {method: 'PUT', token: boss, body: trackBody});
check(
  'answer must be an option',
  (
    await call('/learning/staff/courses/questions', {
      method: 'POST',
      token: boss,
      body: {track: slug, skill: 'practical', question: 'Which one is right here?', options: ['a', 'b'], answer: 3},
    })
  ).status === 400,
);
const answers = {};
for (let i = 0; i < 4; i++) {
  const q = (
    await call('/learning/staff/courses/questions', {
      method: 'POST',
      token: boss,
      body: {
        track: slug,
        skill: 'theoretical',
        question: `Test question number ${i}?`,
        options: ['no', 'yes', 'maybe'],
        answer: 1,
      },
    })
  ).data;
  answers[q._id] = q.answer;
}
check('new track is public', (await call('/learning/tracks')).data?.find((t) => t.slug === slug)?.minutes === 20);
const qa = (
  await call('/learning/exam/start', {method: 'POST', token: user, body: {track: slug, fullName: 'Asha Verma'}})
).data;
check(
  'exam draws the track count with its time',
  qa?.questions?.length === 3 && Math.abs(new Date(qa.endsAt) - Date.now() - 20 * 60_000) < 60_000,
  qa,
);
const qaDone = (await call(`/learning/exam/${qa.id}/submit`, {method: 'POST', token: user, body: {answers}})).data;
check('admin questions score', qaDone?.passed && qaDone.certificate?.trackName === 'QA testing', qaDone);
const lesson = (
  await call('/learning/staff/courses/lessons', {
    method: 'POST',
    token: boss,
    body: {
      track: slug,
      order: 1,
      title: 'What a test is',
      body: 'A test checks that the software does what it should, every time.',
      practice: [{question: 'A test checks…', options: ['behaviour', 'colours'], answer: 0, explain: 'Behaviour.'}],
      published: true,
    },
  })
).data;
const lessonRow = (await call(`/learning/lessons?track=${slug}`)).data?.[0];
check('published lesson lessonRow without its body', lessonRow?.practice === 1 && !('body' in lessonRow), lessonRow);
const readLesson = (await call(`/learning/lessons/${lesson._id}`)).data;
check('lesson hides practice answers', readLesson?.body && !('answer' in readLesson.practice[0]), readLesson);
const tryLesson = (a) =>
  call(`/learning/lessons/${lesson._id}/check`, {method: 'POST', token: user, body: {answers: [a]}});
check('wrong practice is not done', (await tryLesson(1)).data?.done === false);
check('right practice finishes the lesson', (await tryLesson(0)).data?.done === true);
check(
  'progress kept',
  (await call('/learning/lessons/progress', {token: user})).data?.some((p) => p.lessonId === lesson._id),
);
const draftLesson = (
  await call('/learning/staff/courses/lessons', {
    method: 'POST',
    token: boss,
    body: {
      track: slug,
      order: 2,
      title: 'Draft lesson',
      body: 'Not ready yet, still being written.',
      practice: [],
      published: false,
    },
  })
).data;
check('draft lessons stay hidden', (await call(`/learning/lessons/${draftLesson._id}`)).status === 404);
await call(`/learning/staff/courses/tracks/${slug}`, {method: 'PUT', token: boss, body: {...trackBody, active: false}});
check(
  'a switched-off track takes no exams',
  (await call('/learning/exam/start', {method: 'POST', token: user, body: {track: slug, fullName: 'Asha Verma'}}))
    .status === 404,
);

check(
  'search finds lessons and open roles',
  (await call('/learning/search?q=What a test')).data?.some((h) => h.kind === 'Lesson'),
);
check('search needs two letters', (await call('/learning/search?q=a')).status === 400);

// ── Intern programme: places, AI-set tasks, live classes, paid work ─────
check('programmes are listed', (await call('/learning/programs')).data?.length === 4);
check(
  'only a superadmin sets a programme price',
  (await call('/learning/staff/program/programs/3', {method: 'PUT', token: user, body: {price: 50000, active: true}}))
    .status === 403,
);
await call('/learning/staff/program/programs/3', {method: 'PUT', token: boss, body: {price: 50000, active: true}});
check('price shows', (await call('/learning/programs')).data?.find((p) => p.months === 3)?.price === 50000);
check(
  'a place needs a Bharat ID',
  (await call('/learning/program/buy', {method: 'POST', token: co, body: {months: 3}})).error?.code ===
    'NEEDS_BHARAT_ID',
);
const progWalletBefore = (await call('/wallet', {token: user})).data.balance;
const progPlace = (await call('/learning/program/buy', {method: 'POST', token: user, body: {months: 3}})).data;
check('buy a place from the wallet', progPlace?.status === 'active' && progPlace.paid === 50000, progPlace);
check('paid once', (await call('/wallet', {token: user})).data.balance === progWalletBefore - 50000);
check(
  'one running place',
  (await call('/learning/program/buy', {method: 'POST', token: user, body: {months: 3}})).status === 409,
);
let progMe = (await call('/learning/program/me', {token: user})).data;
check(
  'paid work waits for a profile',
  !progMe?.eligible && progMe.checks.bharatId && progMe.checks.certified && !progMe.checks.profile,
  progMe,
);
check('tasks wait for a profile', (await call('/learning/program/tasks', {token: user})).status === 409);
await call('/learning/program/profile', {
  method: 'PUT',
  token: user,
  body: {fullName: 'Asha Verma', track: 'web-development', skills: ['html', 'css']},
});
progMe = (await call('/learning/program/me', {token: user})).data;
check('eligible for paid work', progMe?.eligible === true, progMe);
const progTasks = (await call('/learning/program/tasks', {token: user})).data;
check(
  'daily, weekly and monthly tasks are written',
  progTasks?.current?.map((t) => t.cadence).join() === 'daily,weekly,monthly' &&
    progTasks.current.every((t) => t.by !== 'pending'),
  progTasks,
);
check(
  'the same progTasks come back',
  (await call('/learning/program/tasks', {token: user})).data?.current?.[0]?._id === progTasks.current[0]._id,
);
const dailyTask = progTasks.current[0];
const sendDaily = () =>
  call(`/learning/program/tasks/${dailyTask._id}/submit`, {
    method: 'POST',
    token: user,
    body: {answer: 'I built a page.'},
  });
check('send a task', ['submitted', 'graded'].includes((await sendDaily()).data?.status));
check('a task is sent once', (await sendDaily()).status === 409);
check(
  'staff grade a task',
  (await call(`/learning/staff/program/tasks/${dailyTask._id}`, {method: 'PATCH', token: boss, body: {grade: 80}})).data
    ?.status === 'graded',
);
const liveNow = (
  await call('/learning/staff/program/classes', {
    method: 'POST',
    token: boss,
    body: {
      title: 'Intro to the web',
      startsAt: new Date().toISOString(),
      minutes: 60,
      link: 'https://meet.example.com/abc',
    },
  })
).data;
const laterClass = (
  await call('/learning/staff/program/classes', {
    method: 'POST',
    token: boss,
    body: {
      title: 'CSS layout',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      minutes: 60,
      link: 'https://meet.example.com/def',
    },
  })
).data;
const myClasses = (await call('/learning/classes', {token: user})).data;
check(
  'classes listed without their links',
  myClasses?.some((c) => c._id === liveNow._id) && !myClasses.some((c) => c.link),
);
check('classes need a place', (await call('/learning/classes', {token: co})).status === 403);
check(
  'join a running class',
  (await call(`/learning/classes/${liveNow._id}/join`, {method: 'POST', token: user})).data?.link ===
    'https://meet.example.com/abc',
);
check(
  'a future class is not open yet',
  (await call(`/learning/classes/${laterClass._id}/join`, {method: 'POST', token: user})).status === 409,
);
check(
  'attendance kept',
  (await call('/learning/classes', {token: user})).data?.find((c) => c._id === liveNow._id)?.attended === true,
);
check(
  'video storage says when it is not set up',
  (await call('/learning/staff/program/video-ready', {token: boss})).data?.ready === false &&
    (
      await call(`/learning/staff/program/classes/${liveNow._id}/recording`, {
        method: 'POST',
        token: boss,
        body: {name: 'class.mp4', type: 'video/mp4', size: 1000},
      })
    ).status === 503,
);
const paidJob = (
  await call('/learning/staff/program/work', {
    method: 'POST',
    token: boss,
    body: {
      title: 'Build the Foundation donors page',
      brief: 'A simple page listing the Foundation drives with their dates.',
      source: 'Pirento Foundation',
      track: 'web-development',
      skills: ['html'],
      pay: 20000,
    },
  })
).data;
const paidSug = (await call(`/learning/staff/program/work/${paidJob._id}/suggest`, {method: 'POST', token: boss})).data;
check('a suggestion with its reason', Boolean(paidSug?.suggestion?.userId && paidSug.suggestion.reason), paidSug);
check(
  'only eligible interns get paid work',
  (
    await call(`/learning/staff/program/work/${paidJob._id}/assign`, {
      method: 'POST',
      token: boss,
      body: {userId: 'nobody'},
    })
  ).status === 409,
);
check(
  'assign',
  (
    await call(`/learning/staff/program/work/${paidJob._id}/assign`, {
      method: 'POST',
      token: boss,
      body: {userId: progMe.enrolment.userId},
    })
  ).data?.status === 'assigned',
);
check(
  'the intern sees their work',
  (await call('/learning/work/mine', {token: user})).data?.some((x) => x._id === paidJob._id),
);
check(
  'a javascript: link is refused',
  (
    await call(`/learning/work/${paidJob._id}/submit`, {
      method: 'POST',
      token: user,
      body: {answer: 'Done', link: 'javascript:alert(1)'},
    })
  ).status === 400,
);
check(
  'intern sends the work',
  (
    await call(`/learning/work/${paidJob._id}/submit`, {
      method: 'POST',
      token: user,
      body: {answer: 'Done', link: 'https://example.com/donors'},
    })
  ).data?.status === 'submitted',
);
const progBeforePay = (await call('/wallet', {token: user})).data.balance;
const approvedJob = (
  await call(`/learning/staff/program/work/${paidJob._id}/review`, {
    method: 'PATCH',
    token: boss,
    body: {status: 'approved', grade: 90},
  })
).data;
check(
  'approval pays the wallet once',
  approvedJob?.paid && (await call('/wallet', {token: user})).data.balance === progBeforePay + 20000,
  approvedJob,
);
check(
  'nothing more to pay',
  (await call(`/learning/staff/program/work/${paidJob._id}/pay`, {method: 'POST', token: boss})).status === 404,
);
check(
  'resume draft needs the AI',
  (await call('/learning/program/resume', {method: 'POST', token: user})).status === 503,
);
const progEnded = (
  await call(`/learning/staff/program/enrolments/${progPlace._id}/finish`, {method: 'POST', token: boss})
).data;
check(
  'finishing fixes the mark and issues the certificate',
  progEnded?.status === 'finished' &&
    progEnded.score.work === 90 &&
    progEnded.score.tasks === 80 &&
    /^PC-/.test(progEnded.certificateCode ?? ''),
  progEnded,
);
const progCert = (await call(`/learning/verify/${progEnded.certificateCode}`)).data;
check(
  'programme certificate verifies',
  progCert?.kind === 'program' && progCert.percent === progEnded.score.total,
  progCert,
);
check(
  'a finished progPlace is not finished twice',
  (await call('/learning/program/finish', {method: 'POST', token: user})).status === 404,
);

// ── Admin: prices, coupon given back ────────────────────────────────────
check(
  'staff cannot change prices',
  (await call('/catalog/staff/prices/gst-registration', {method: 'PATCH', token: staffToken, body: {price: 1}}))
    .status === 403,
);
await call('/catalog/staff/prices/gst-registration', {method: 'PATCH', token: boss, body: {price: 1199}});
check('new price is public', (await call('/catalog/prices')).data?.['gst-registration']?.price === 1199);
const repriced = (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', intake}}))
  .data;
check('orders charge the new price', repriced?.amount === 119900, repriced);
await call('/catalog/staff/prices/gst-registration', {
  method: 'PATCH',
  token: boss,
  body: {price: null, offSale: true},
});
check(
  'off-sale service takes no orders',
  (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', intake}})).error
    ?.code === 'NOT_FOR_SALE',
);
await call('/catalog/staff/prices/gst-registration', {method: 'PATCH', token: boss, body: {price: null}});
check('reset removes the price change', !(await call('/catalog/prices')).data?.['gst-registration']?.price);
check('service page shows the live price', (await call('/catalog/services/gst-registration')).data?.price === 999);
const code2 = `BACK${Date.now().toString().slice(-6)}`;
const cp2 = (
  await call('/orders/staff/coupons', {
    method: 'POST',
    token: boss,
    body: {code: code2, kind: 'flat', value: 100, maxUses: 1},
  })
).data;
const o2 = (
  await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', coupon: code2, intake}})
).data;
const usesOf = async () =>
  (await call('/orders/staff/coupons', {token: boss})).data?.find((c) => c._id === cp2._id)?.uses;
check('an unpaid order does not use the code up', (await usesOf()) === 0);
await call(`/orders/${o2._id}/cancel`, {method: 'POST', token: user});
const o3 = (
  await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', coupon: code2, intake}})
).data;
await call('/wallet/staff/adjust', {
  method: 'POST',
  token: boss,
  body: {
    key: crypto.randomUUID(),
    userId: (await call('/auth/me', {token: user})).data._id,
    type: 'credit',
    amount: o3.amount / 100,
    reason: 'Test',
  },
});
await call(`/orders/${o3._id}/pay/wallet`, {method: 'POST', token: user});
check('paying counts the code', (await usesOf()) === 1);
{
  // Paid: due 7 days on (GST registration takes 3-7 days); the due date lands a moment after payment.
  const due = await (async () => {
    for (let i = 0; i < 20; i++) {
      const o = (await call(`/orders/${o3._id}`, {token: user})).data;
      if (o?.dueAt) return o;
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  })();
  check(
    'a paid order gets its due date from the delivery time',
    due && Math.round((new Date(due.dueAt) - new Date(due.paidAt)) / 86_400_000) === 7,
    due && [due.paidAt, due.dueAt],
  );
  check(
    'the overdue view lists only late work',
    (await call('/orders/staff/queue?overdue=1', {token: boss})).data?.every((o) => new Date(o.dueAt) < new Date()),
  );
}
check(
  'a used-up code is refused',
  (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', coupon: code2, intake}}))
    .error?.code === 'COUPON',
);

// A code with one use left, on two unpaid orders paid at the same moment: one pays, one is refused, no overshoot.
const code3 = `LAST${Date.now().toString().slice(-6)}`;
const cp3 = (
  await call('/orders/staff/coupons', {
    method: 'POST',
    token: boss,
    body: {code: code3, kind: 'flat', value: 100, maxUses: 1},
  })
).data;
const placeWith = async () =>
  (await call('/orders', {method: 'POST', token: user, body: {serviceSlug: 'gst-registration', coupon: code3, intake}}))
    .data;
const [oa, ob] = [await placeWith(), await placeWith()];
await call('/wallet/staff/adjust', {
  method: 'POST',
  token: boss,
  body: {
    key: crypto.randomUUID(),
    userId: (await call('/auth/me', {token: user})).data._id,
    type: 'credit',
    amount: (oa.amount + ob.amount) / 100,
    reason: 'Test',
  },
});
const walletBefore = (await call('/wallet', {token: user})).data.balance;
const both = await Promise.all([oa, ob].map((o) => call(`/orders/${o._id}/pay/wallet`, {method: 'POST', token: user})));
const uses3 = (await call('/orders/staff/coupons', {token: boss})).data?.find((c) => c._id === cp3._id)?.uses;
check(
  'a code with one use left pays one order, not two',
  both.filter((r) => r.status === 200).length === 1 &&
    both.find((r) => r.status !== 200)?.error?.code === 'CODE_USED_UP' &&
    uses3 === 1 &&
    (await call('/wallet', {token: user})).data.balance === walletBefore - oa.amount,
  {statuses: both.map((r) => r.status), uses3},
);
check(
  'retrying the paid one does not count the code again',
  (await call(`/orders/${both.find((r) => r.status === 200).data._id}/pay/wallet`, {method: 'POST', token: user}))
    .status === 200 &&
    (await call('/orders/staff/coupons', {token: boss})).data?.find((c) => c._id === cp3._id)?.uses === 1,
);

// ── Sign-in methods: Bharat ID, staff door, providers ───────────────────
const providers = (await call('/auth/providers')).data;
// Mobile is on outside production (codes show on screen) and in production only with SMS_WEBHOOK_URL.
check(
  'providers',
  providers?.email && providers.bharatId && providers.password && typeof providers.mobile === 'boolean',
  providers,
);
check(
  'Google off without a client id',
  (await call('/auth/google', {method: 'POST', body: {idToken: 'x'.repeat(30)}})).status === 404,
);
const userMe2 = (await call('/auth/me', {token: user})).data;
// One digit off: the check digit catches it before any lookup.
const typo = appr.bharatId.slice(0, 9) + ((Number(appr.bharatId[9]) + 1) % 10);
check(
  'Bharat ID with a typo is refused',
  (await call('/auth/otp/bharat-id/request', {method: 'POST', body: {bharatId: typo}})).status === 400,
);
const bidReq = (await call('/auth/otp/bharat-id/request', {method: 'POST', body: {bharatId: appr.bharatId}})).data;
check(
  'Bharat ID code goes to a masked email',
  bidReq?.sent && /•••@/.test(bidReq.sentTo) && !bidReq.sentTo.includes(userMe2.email),
  bidReq,
);
const bidLogin = (
  await call('/auth/otp/bharat-id/verify', {method: 'POST', body: {bharatId: appr.bharatId, code: bidReq.devCode}})
).data;
check('Bharat ID signs in the holder', bidLogin?.user?._id === userMe2._id, bidLogin);
check(
  'an unissued Bharat ID is refused',
  (await call('/auth/otp/bharat-id/request', {method: 'POST', body: {bharatId: '1000000001'}})).error?.code !==
    undefined,
);

const root = (await staffIn({staffId: 'root.admin', password: 'change-me-now-123'})).data;
check('seeded superadmin signs in with staff ID', root?.user?.role === 'superadmin', root);
const sid = `ops${Date.now().toString().slice(-6)}`;
const made = await call('/auth/admin/staff', {
  method: 'POST',
  token: root.token,
  body: {staffId: sid, email: `${sid}@example.com`, role: 'staff', password: 'first-pass-123'},
});
check(
  'superadmin issues a staff ID',
  made.status === 201 && made.data.staffId === sid && !('passwordHash' in made.data),
  made,
);
// Operations staff see their own work and unassigned work, never someone else's.
const other = (await staffIn({staffId: sid, password: 'first-pass-123'})).data.token;
check(
  "staff cannot pay or cancel a customer's order",
  (await call(`/orders/${disc._id}/pay/wallet`, {method: 'POST', token: root.token})).status === 404 &&
    (await call(`/orders/${disc._id}/cancel`, {method: 'POST', token: root.token})).status === 404,
);
check(
  'other staff cannot open an order taken by someone else',
  (await call(`/orders/${disc._id}`, {token: other})).status === 404,
);
check(
  "other staff's queue leaves it out",
  !(await call('/orders/staff/queue?status=pending_payment', {token: other})).data?.some((o) => o._id === disc._id),
);
check('a superadmin still sees it', (await call(`/orders/${disc._id}`, {token: root.token})).status === 200);
check('operations staff see no money totals', (await call('/orders/staff/stats', {token: other})).status === 403);
check('operations staff see no workload', (await call('/orders/staff/workload', {token: other})).status === 403);
check(
  'staff cannot issue staff IDs',
  (
    await call('/auth/admin/staff', {
      method: 'POST',
      token: staffToken,
      body: {staffId: 'x1y2z3', email: 'x@example.com', role: 'staff', password: 'abcdefghijk'},
    })
  ).status === 403,
);
const wrong = await staffIn({staffId: sid, password: 'not-the-password'});
check('wrong password', wrong.status === 401 && wrong.error.message === 'Wrong staff ID or password');
const unknown = await call('/auth/staff/login', {
  method: 'POST',
  body: {staffId: `nobody.${Date.now()}`, password: 'whatever-123'}, // new each run: the backoff remembers a day
});
check('unknown staff ID answers the same', unknown.status === 401 && unknown.error.message === wrong.error.message);
check('a wrong try slows the next', (await staffIn({staffId: sid, password: 'first-pass-123'})).status === 429);
await new Promise((r) => setTimeout(r, 1100));
const opsLogin = (await staffIn({staffId: sid, password: 'first-pass-123'})).data;
check('new staff signs in', opsLogin?.user?.role === 'staff');
const half = (await call('/auth/staff/login', {method: 'POST', body: {staffId: sid, password: 'first-pass-123'}})).data;
check('a staff password alone opens no session', half?.twoStep === true && !half.token && Boolean(half.ticket), half);
check(
  'a wrong staff code is refused',
  (
    await call('/auth/staff/login/code', {
      method: 'POST',
      body: {ticket: half?.ticket, code: half?.devCode === '000000' ? '111111' : '000000'},
    })
  ).status === 400,
);
check(
  'a forged staff ticket is refused',
  (await call('/auth/staff/login/code', {method: 'POST', body: {ticket: 'x.y.z', code: '123456'}})).status === 401,
);
check(
  'change own password needs the current one',
  (
    await call('/auth/me/password', {
      method: 'PATCH',
      token: opsLogin.token,
      body: {current: 'nope', next: 'second-pass-123'},
    })
  ).status === 400,
);
await call('/auth/me/password', {
  method: 'PATCH',
  token: opsLogin.token,
  body: {current: 'first-pass-123', next: 'second-pass-123'},
});
check('changed password works', Boolean((await staffIn({staffId: sid, password: 'second-pass-123'})).data?.token));
await call(`/auth/admin/users/${made.data._id}/password`, {
  method: 'PATCH',
  token: root.token,
  body: {password: 'reset-pass-123'},
});
check('superadmin reset works', Boolean((await staffIn({staffId: sid, password: 'reset-pass-123'})).data?.token));
await call(`/auth/admin/users/${made.data._id}/role`, {method: 'PATCH', token: root.token, body: {role: 'customer'}});
check(
  'a right password without a staff role is refused like a wrong one',
  (await staffIn({staffId: sid, password: 'reset-pass-123'})).error?.message === 'Wrong staff ID or password',
);
check(
  'failed staff sign-ins are audited',
  ((await call('/auth/admin/audit?action=auth.staff_login_failed', {token: boss})).data?.items ?? []).some(
    (r) => r.target === sid,
  ),
);

// ── Accounts: sign-up, user ID + password, mobile, forgot password / user ID ──
{
  const stranger = `nobody${Date.now()}@example.com`;
  const sc = (await call('/auth/otp/request', {method: 'POST', body: {email: stranger}})).data;
  const no = await call('/auth/otp/verify', {method: 'POST', body: {email: stranger, code: sc.devCode}});
  check(
    'email code does not create an account without the terms',
    no.status === 404 && no.error.code === 'NO_ACCOUNT',
    no,
  );

  const n = Date.now().toString().slice(-8);
  const mobile = `9${n.padStart(9, '0')}`;
  const regEmail = `reg${n}@example.com`;
  check(
    'sign-up refuses a bad mobile',
    (await call('/auth/register/start', {method: 'POST', body: {name: 'Asha', email: regEmail, phone: '12345'}}))
      .status === 400,
  );
  const start = (
    await call('/auth/register/start', {method: 'POST', body: {name: 'Asha Verma', email: regEmail, phone: mobile}})
  ).data;
  check(
    'sign-up sends both codes',
    start?.devCodes?.email && start.devCodes.phone && /•••/.test(start.sentTo.phone),
    start,
  );
  const badCodes = await call('/auth/register/verify', {
    method: 'POST',
    body: {name: 'Asha Verma', email: regEmail, phone: mobile, emailCode: start.devCodes.email, phoneCode: '000000'},
  });
  check('sign-up needs the right mobile code', badCodes.status === 400);
  const again = (
    await call('/auth/register/start', {method: 'POST', body: {name: 'Asha Verma', email: regEmail, phone: mobile}})
  ).data;
  const {ticket} =
    (
      await call('/auth/register/verify', {
        method: 'POST',
        body: {
          name: 'Asha Verma',
          email: regEmail,
          phone: mobile,
          emailCode: again.devCodes.email,
          phoneCode: again.devCodes.phone,
        },
      })
    ).data ?? {};
  check('both codes give a ticket', Boolean(ticket));
  const uname = `asha${n}`;
  check('user ID is free', (await call(`/auth/register/username/${uname}`)).data?.free === true);
  check(
    'terms must be accepted',
    (await call('/auth/register', {method: 'POST', body: {ticket, username: uname, password: 'goodpass123'}}))
      .status === 400,
  );
  check(
    'weak password refused',
    (
      await call('/auth/register', {
        method: 'POST',
        body: {ticket, username: uname, password: 'short', acceptTerms: true},
      })
    ).status === 400,
  );
  const made = (
    await call('/auth/register', {
      method: 'POST',
      body: {ticket, username: uname, password: 'goodpass123', acceptTerms: true},
    })
  ).data;
  check(
    'account created and signed in',
    made?.user?.username === uname && made.user.phone === `+91${mobile}` && made.user.termsVersion,
    made,
  );
  check('no password hash goes out', !JSON.stringify(made).includes('scrypt'));
  check(
    'email taken now',
    (await call('/auth/register/start', {method: 'POST', body: {name: 'X Y', email: regEmail, phone: '9123456789'}}))
      .error?.code === 'EMAIL_TAKEN',
  );

  const byId = (await call('/auth/password/login', {method: 'POST', body: {login: uname, password: 'goodpass123'}}))
    .data;
  check('sign in with user ID + password', byId?.user?.email === regEmail);
  const byMail = (
    await call('/auth/password/login', {method: 'POST', body: {login: regEmail.toUpperCase(), password: 'goodpass123'}})
  ).data;
  check('sign in with email + password', byMail?.user?.username === uname);
  const wrongPw = await call('/auth/password/login', {
    method: 'POST',
    body: {login: `ghost${n}`, password: 'whatever123'},
  });
  check(
    'unknown user ID answers like a wrong password',
    wrongPw.status === 401 && wrongPw.error.message === 'Wrong user ID or password',
  );

  const pr = (await call('/auth/otp/phone/request', {method: 'POST', body: {phone: `+91 ${mobile}`}})).data;
  check('mobile code to a masked number', pr?.sent && pr.sentTo.endsWith(mobile.slice(-4)), pr);
  const byPhone = (await call('/auth/otp/phone/verify', {method: 'POST', body: {phone: mobile, code: pr.devCode}}))
    .data;
  check('sign in with mobile code', byPhone?.user?.username === uname);
  check(
    'unknown mobile has no account',
    (await call('/auth/otp/phone/request', {method: 'POST', body: {phone: '9000000001'}})).error?.code === 'NO_ACCOUNT',
  );

  const fp = (await call('/auth/password/forgot', {method: 'POST', body: {login: uname}})).data;
  check('forgot password sends a code to the email', fp?.sent && fp.sentTo.includes('•••'), fp);
  const reset = (
    await call('/auth/password/reset', {
      method: 'POST',
      body: {login: uname, code: fp.devCode, password: 'newpass4567'},
    })
  ).data;
  check('reset password signs in', reset?.user?.username === uname);
  check(
    'old password stops working',
    (await call('/auth/password/login', {method: 'POST', body: {login: uname, password: 'goodpass123'}})).status ===
      401,
  );
  await new Promise((r) => setTimeout(r, 1100)); // the wrong try above slowed this account for a second
  check(
    'new password works',
    Boolean(
      (await call('/auth/password/login', {method: 'POST', body: {login: uname, password: 'newpass4567'}})).data?.token,
    ),
  );
  check(
    'forgot user ID answers the same for anyone',
    (await call('/auth/username/forgot', {method: 'POST', body: {contact: `+91${mobile}`}})).data?.sent &&
      (await call('/auth/username/forgot', {method: 'POST', body: {contact: 'nobody@example.com'}})).data?.sent,
  );

  // An account made by email code can set its first password and pick a user ID.
  const codeOnly = await login(`codeonly${n}@example.com`);
  check(
    'first password needs no current one',
    (await call('/auth/me/password', {method: 'PATCH', token: codeOnly, body: {next: 'firstpass123'}})).data?.changed,
  );
  check(
    'pick a user ID once',
    (await call('/auth/me/username', {method: 'PATCH', token: codeOnly, body: {username: `co${n}`}})).data?.username ===
      `co${n}`,
  );
  check(
    'user ID set only once',
    (await call('/auth/me/username', {method: 'PATCH', token: codeOnly, body: {username: `co2${n}`}})).status === 409,
  );
}

// ── Account deletion ────────────────────────────────────────────────────
const leaver = await loginWithCookie(`leaver${Date.now()}@example.com`);
const leaverMe = (await call('/auth/me', {token: leaver.token})).data;
await call('/vault/credentials', {
  method: 'POST',
  token: leaver.token,
  body: {label: 'Bank', username: 'me', password: 'secret'},
});
const leaverTicket = (
  await call('/support', {method: 'POST', token: leaver.token, body: {subject: 'My PAN', message: 'PAN ABCDE1234F'}})
).data;
const asks = await Promise.all(
  [1, 2].map(() => call('/auth/me/deletion', {method: 'POST', token: leaver.token, body: {reason: 'Done'}})),
);
check(
  'ask to delete, once even on a double click',
  asks.filter((r) => r.status === 201).length === 1 && asks.filter((r) => r.status === 409).length === 1,
  asks.map((r) => r.status),
);
check('ask once', (await call('/auth/me/deletion', {method: 'POST', token: leaver.token, body: {}})).status === 409);
check('staff cannot see deletions', (await call('/auth/admin/deletions', {token: staffToken})).status === 403);
const dreq = (await call('/auth/admin/deletions', {token: boss})).data.find((d) => d.userId === leaverMe._id);
await call('/wallet/staff/adjust', {
  method: 'POST',
  token: boss,
  body: {key: crypto.randomUUID(), userId: leaverMe._id, type: 'credit', amount: 10, reason: 'Test'},
});
check(
  'cannot delete while money is held',
  (await call(`/auth/admin/deletions/${dreq._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}})).error
    ?.code === 'HAS_BALANCE',
);
await call('/wallet/staff/adjust', {
  method: 'POST',
  token: boss,
  body: {key: crypto.randomUUID(), userId: leaverMe._id, type: 'debit', amount: 10, reason: 'Test'},
});
const gone = (
  await call(`/auth/admin/deletions/${dreq._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}})
).data;
check('deletion approved', gone?.status === 'approved', gone);
const anon = (await call(`/auth/admin/users/${leaverMe._id}`, {token: boss})).data;
check(
  'account anonymised',
  anon?.email.endsWith('@deleted.invalid') && anon.suspended && !anon.name && !anon.phone && !anon.username,
);
const keptTicket = (await call(`/support/${leaverTicket._id}`, {token: boss})).data;
check(
  'their ticket keeps no email or words',
  keptTicket?.email.endsWith('@deleted.invalid') && !JSON.stringify(keptTicket.messages).includes('ABCDE1234F'),
  keptTicket,
);
check(
  'sessions ended',
  (await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: leaver.cookie}})).status === 401,
);
// Sign out of every device: both sessions' refresh cookies stop working.
const roamer = `roamer${Date.now()}@example.com`;
const laptop = await loginWithCookie(roamer);
const phone = await loginWithCookie(roamer);
check(
  'sign out everywhere',
  (await call('/auth/logout/everywhere', {method: 'POST', token: laptop.token})).status === 200,
);
check(
  'every device is signed out',
  (await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: laptop.cookie}})).status === 401 &&
    (await fetch(B + '/auth/refresh', {method: 'POST', headers: {cookie: phone.cookie}})).status === 401,
);
const wanted2 = [
  'coupon.create',
  'order.assign',
  'order.message',
  'ticket.note',
  'wallet.credit',
  'withdrawal.paid',
  'withdrawal.rejected',
  'settings.update',
  'opening.create',
  'account.delete.approve',
  'role.products',
];
const audit2 = await auditHas(wanted2);
check(
  'new actions are audited',
  wanted2.every((a) => audit2.has(a)),
  wanted2.filter((a) => !audit2.has(a)),
);

// ── Admin: a new Legal package, its questions beforeQs and afterQs payment ──
const pack = `Startup pack ${Date.now().toString(36)}`;
const packBody = {
  product: 'legal',
  name: pack,
  category: 'Packages',
  description: 'Company, GST and trademark together.',
  deliveryTime: '20-25 days',
  price: 4999,
  includes: ['Private Limited Company', 'GST Registration'],
};
check(
  'only a superadmin adds a service',
  (await call('/catalog/staff/services', {method: 'POST', token: staffToken, body: packBody})).status === 403,
);
const pkg = (await call('/catalog/staff/services', {method: 'POST', token: boss, body: packBody})).data;
check('a package pkg in admin carries its product in the slug', pkg?.slug?.startsWith('legal-startup-pack'), pkg);
check(
  'the same name twice is refused',
  (await call('/catalog/staff/services', {method: 'POST', token: boss, body: packBody})).status === 409,
);
check(
  'the new package is lessonRow on Legal',
  (await call('/catalog/products/legal')).data?.services?.some((sv) => sv.slug === pkg?.slug && sv.price === 4999),
);
const setQs = (questions, afterQuestions, token = boss) =>
  call(`/catalog/staff/services/${pkg?.slug}/questions`, {method: 'PUT', token, body: {questions, afterQuestions}});
const beforeQs = [
  {id: 'companyName', label: 'Proposed company name', required: true},
  {id: 'plan', label: 'Which plan suits you?', options: ['Basic', 'Full']},
];
const afterQs = [
  {id: 'directors', label: 'Names of the directors', required: true},
  {id: 'office', label: 'Is the office rented?', options: ['Rented', 'Owned']},
];
check(
  'questions may not take checkout’s own ids',
  (await setQs([{id: 'phone', label: 'Phone again'}], null)).status === 400,
);
check(
  'a choice needs two options',
  (await setQs([{id: 'x', label: 'Pick one', options: ['Only']}], null)).status === 400,
);
check('staff cannot set questions', (await setQs(beforeQs, afterQs, staffToken)).status === 403);
check('questions saved', (await setQs(beforeQs, afterQs)).data?.afterQuestions?.length === 2);
const packOrder = (b) => call('/orders', {method: 'POST', token: user, body: {serviceSlug: pkg?.slug, intake: b}});
check(
  'checkout asks the new questions, not the old ones',
  (await packOrder({phone: '9876500000', plan: 'Full'})).status === 400,
);
const pkgOrder = (await packOrder({phone: '9876500000', companyName: 'Acme Labs', plan: 'Full', state: 'Goa'})).data;
check(
  'the order keeps what it was asked',
  pkgOrder?.amount === 499900 &&
    pkgOrder.intake.companyName === 'Acme Labs' &&
    !pkgOrder.intake.state &&
    pkgOrder.asked?.length === 3,
  pkgOrder,
);
const sendDetails = (answers, token = user) =>
  call(`/orders/${pkgOrder?._id}/details`, {method: 'PUT', token, body: {answers}});
check('no sendDetails beforeQs payment', (await sendDetails({directors: 'A, B', office: 'Rented'})).status === 409);
await call('/wallet/topup', {method: 'POST', token: user, body: {amount: 4999}});
await call(`/orders/${pkgOrder?._id}/pay/wallet`, {method: 'POST', token: user});
check('a missing answer is refused', (await sendDetails({office: 'Rented'})).status === 400);
check(
  'someone else cannot answer',
  (await sendDetails({directors: 'X', office: 'Rented'}, await login(`y${Date.now()}@example.com`))).status === 404,
);
const answeredPkg = (await sendDetails({directors: 'Asha Rao, Vikram Shah', office: 'Rented', evil: 'x'})).data;
check(
  'after-payment answers are kept',
  answeredPkg?.details?.directors === 'Asha Rao, Vikram Shah' && !answeredPkg.details.evil && answeredPkg.detailsAt,
  answeredPkg,
);
// Later edits to the questions never change an order already placed.
await setQs(null, null);
const keptPkg = (await call(`/orders/${pkgOrder?._id}`, {token: boss})).data;
check(
  'a placed order keeps its questions',
  keptPkg?.afterQuestions?.length === 2 && keptPkg.asked?.length === 3,
  keptPkg,
);
check('back to the standard questions', !(await call('/catalog/services/' + pkg?.slug)).data?.questions);
await call(`/catalog/staff/services/${pkg?.slug}`, {
  method: 'PATCH',
  token: boss,
  body: {...packBody, product: undefined, price: 5499},
});
check('editing a package changes its price', (await call(`/catalog/services/${pkg?.slug}`)).data?.price === 5499);
check(
  'base services cannot be deleted',
  (await call('/catalog/staff/services/gst-registration', {method: 'DELETE', token: boss})).status === 404,
);
await call(`/catalog/staff/services/${pkg?.slug}`, {method: 'DELETE', token: boss});
check('a deleted package takes no orders', (await packOrder({phone: '9876500000'})).error?.code === 'NOT_FOR_SALE');
check('its order stays', (await call(`/orders/${pkgOrder?._id}`, {token: user})).data?.serviceName === pack);

// ── Service pages and packages ───────────────────────────────────────────
const pvt = (await call('/catalog/services/private-limited-company')).data;
check(
  'a service page carries its packages and sections',
  pvt?.packages?.length === 3 &&
    pvt.page?.documents?.length > 0 &&
    pvt.page?.faqs?.length > 0 &&
    pvt.page?.deliverables?.length > 0,
);
const buyPack = (packageId, body = {}) =>
  call('/orders', {
    method: 'POST',
    token: user,
    body: {serviceSlug: 'private-limited-company', packageId, intake: {...intake, directors: '2 directors'}, ...body},
  });
const stdOrder = (await buyPack('standard')).data;
check(
  'a package is charged at its own price and named on the order',
  stdOrder?.amount === 499900 && stdOrder.package?.name === 'Standard',
  stdOrder,
);
check('an unknown package is refused', (await buyPack('gold')).status === 400);
check('no package means the cheapest', (await buyPack(undefined)).data?.amount === 199900);

const putPacks = (packages, token = boss) =>
  call('/catalog/staff/services/gst-registration/packages', {method: 'PUT', token, body: {packages}});
const twoPacks = [
  {id: 'lite', name: 'Lite', price: 1099, includes: ['Filing'], deliveryTime: '5 days'},
  {id: 'plus', name: 'Plus', price: 2999, strike: 3499, includes: ['Filing', '3 returns'], recommended: true},
];
check('only a superadmin sets packages', (await putPacks(twoPacks, staffToken)).status === 403);
check(
  'two packages with one id are refused',
  (await putPacks([twoPacks[0], {...twoPacks[1], id: 'lite'}])).status === 400,
);
check('a struck price must be higher', (await putPacks([{...twoPacks[1], strike: 100}])).status === 400);
check('admin sets the packages', (await putPacks(twoPacks)).data?.price === 1099);
const gstPlus = (
  await call('/orders', {
    method: 'POST',
    token: user,
    body: {serviceSlug: 'gst-registration', packageId: 'plus', intake},
  })
).data;
check('checkout charges the admin package', gstPlus?.amount === 299900, gstPlus);
check('the catalogue packages come back on reset', (await putPacks(null)).data?.packages?.[0]?.id === 'basic');

const putPage = (page, token = boss) =>
  call('/catalog/staff/services/gst-registration/page', {method: 'PUT', token, body: {page}});
check('only a superadmin edits a page', (await putPage({intro: 'x'}, staffToken)).status === 403);
check('an unknown section is refused', (await putPage({colour: 'red'})).status === 400);
await putPage({
  documents: [],
  faqs: [{q: 'Is this a test?', a: 'Yes, it is.'}],
  mistakes: ['Testing on live'],
  costs: [{title: 'Fee', body: 'The price.'}],
});
const editedPage = (await call('/catalog/services/gst-registration')).data?.page;
check(
  'admin can hide a section and rewrite another',
  editedPage?.documents?.length === 0 &&
    editedPage.faqs[0]?.q === 'Is this a test?' &&
    editedPage.steps.length > 0 &&
    editedPage.mistakes[0] === 'Testing on live' &&
    editedPage.costs[0]?.title === 'Fee',
  editedPage,
);
// Pictures: a drawing the site has, a caption, or the team's own https image; nothing else gets through.
check(
  'a picture must be an https link',
  (await putPage({art: {how: {image: 'http://x.example/a.png'}}})).status === 400,
);
check('a script link is refused', (await putPage({art: {how: {image: 'javascript:alert(1)'}}})).status === 400);
check('an unknown drawing is refused', (await putPage({art: {how: {scene: 'nope'}}})).status === 400);
await putPage({
  art: {how: {scene: 'meeting', caption: 'Our team at work'}, faq: {image: 'https://cdn.example.com/a.png'}},
});
const artPage = (await call('/catalog/services/gst-registration')).data?.page;
check(
  'admin sets a section’s drawing, caption and image',
  artPage?.art?.how?.scene === 'meeting' &&
    artPage.art.how.caption === 'Our team at work' &&
    artPage.art.faq.image === 'https://cdn.example.com/a.png',
  artPage?.art,
);
await putPage(null);
check(
  'the standard page comes back on reset',
  (await call('/catalog/services/gst-registration')).data?.page?.documents?.length > 0,
);

// ── Buying without an account ────────────────────────────────────────────
const gMobile = `7${String(Date.now()).slice(-9)}`;
const gEmail = `guest${Date.now()}@example.com`;
const guestBody = {name: 'Kiran Rao', email: gEmail, phone: gMobile, product: 'legal'};
const gReq = (await call('/auth/otp/checkout/request', {method: 'POST', body: guestBody})).data;
check('checkout sends a code to the mobile', gReq?.channel === 'phone' && /•••/.test(gReq.sentTo ?? ''), gReq);
check(
  'the terms must be accepted',
  (await call('/auth/otp/checkout/verify', {method: 'POST', body: {...guestBody, code: gReq.devCode}})).status === 400,
);
const gIn = (
  await call('/auth/otp/checkout/verify', {
    method: 'POST',
    body: {...guestBody, code: gReq.devCode, acceptTerms: true},
  })
).data;
check('verifying makes the account and signs in', Boolean(gIn?.token) && gIn.user?.name === 'Kiran Rao', gIn);
const gOrder = (
  await call('/orders', {
    method: 'POST',
    token: gIn.token,
    body: {
      serviceSlug: 'private-limited-company',
      packageId: 'basic',
      intake: {...intake, directors: '2 directors', phone: gMobile},
    },
  })
).data;
check('the new customer can order', gOrder?.amount === 199900);
const gPhone = (await call('/auth/otp/phone/request', {method: 'POST', body: {phone: gMobile}})).data;
const gBack = (await call('/auth/otp/phone/verify', {method: 'POST', body: {phone: gMobile, code: gPhone?.devCode}}))
  .data;
check(
  'they sign in later with a mobile code',
  gBack?.user?.id === gIn.user.id || gBack?.user?._id === gIn.user._id,
  gBack,
);
// ── Notifications and WhatsApp (the guest account has a mobile) ─────────
{
  const tok = gIn.token;
  const wa = `91${String(gMobile).replace(/\D/g, '').slice(-10)}`;
  const until = async (fn, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      const v = await fn();
      if (v) return v;
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  };
  const p0 = (await call('/auth/me/notice-prefs', {token: tok})).data;
  check(
    'notice choices: email and SMS on, WhatsApp off until they say yes',
    p0?.email && p0.sms && !p0.whatsapp && p0.phone.endsWith(String(gMobile).slice(-4)),
    p0,
  );
  await call('/auth/me/notice-prefs', {
    method: 'PUT',
    token: tok,
    body: {email: true, sms: true, whatsapp: true, muted: ['green']},
  });
  check('only superadmins set notifications', (await call('/auth/staff/notices', {token: tok})).status === 403);
  const ns = (await call('/auth/staff/notices', {token: boss})).data;
  check(
    'every event with its previews, and WhatsApp set up',
    ns?.events.some((e) => e.id === 'ticket.opened' && e.preview.sms && e.preview.whatsapp.template.length === 4) &&
      ns.ready.whatsapp === true,
    ns?.ready,
  );

  const t1 = (
    await call('/support', {method: 'POST', token: tok, body: {subject: 'Where is my parcel?', message: 'Help'}})
  ).data;
  const bellNote = await until(async () =>
    (await call('/auth/me/notices', {token: tok})).data?.items.find((n) => n.event === 'ticket.opened'),
  );
  check(
    'a new ticket is confirmed with its number and link',
    bellNote?.label === `Ticket #${t1?.ticketNo}` && bellNote.link === `/support/${t1?._id}`,
    bellNote,
  );
  const waSent = await until(async () => {
    const sent = await (await fetch(`${DIGIO}/__test/whatsapp`)).json();
    return sent.find((m) => m.to === wa && JSON.stringify(m).includes(String(t1?.ticketNo)));
  });
  check(
    'and on WhatsApp through the approved update template',
    waSent?.type === 'template' &&
      waSent.template.name === 'pirento_update' &&
      waSent.template.components[0].parameters.length === 4,
    waSent,
  );
  await call('/auth/staff/notices/ticket.opened', {
    method: 'PUT',
    token: boss,
    body: {channels: {dashboard: true, email: true, sms: false, whatsapp: false}},
  });
  const t2 = (await call('/support', {method: 'POST', token: tok, body: {subject: 'Second question', message: 'Hi'}}))
    .data;
  const skipped = await until(async () =>
    (
      await call('/auth/staff/notices/log?event=ticket.opened&channel=whatsapp&status=skipped', {token: boss})
    ).data?.items.find((r) => r.reason === 'off for this event'),
  );
  check('a channel admin turned off is skipped, and logged', skipped?.reason === 'off for this event', {skipped, t2});
  await call('/auth/staff/notices/ticket.opened', {
    method: 'PUT',
    token: boss,
    body: {channels: {dashboard: true, email: true, sms: false, whatsapp: true}},
  });
  const tested = (await call('/auth/staff/notices/order.update/test', {method: 'POST', token: boss})).data;
  check('admin sends a test to themselves', tested?.route.dashboard === true, tested);

  // The WhatsApp bot, through Meta's signed webhook.
  const sign = (body) => `sha256=${crypto.createHmac('sha256', 'test-wa-secret').update(body).digest('hex')}`;
  const inbound = (from, text, id) => {
    const body = JSON.stringify({
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{wa_id: from, profile: {name: 'Guest'}}],
                messages: [{from, id, type: 'text', text: {body: text}}],
              },
            },
          ],
        },
      ],
    });
    return fetch(`${B}/support/whatsapp/webhook`, {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-hub-signature-256': sign(body)},
      body,
    });
  };
  const chatOf = async (number) =>
    (await call(`/support/staff/whatsapp?q=${number}`, {token: boss})).data?.items.find((c) => c.wa === number);
  const messagesOf = async (id) => (await call(`/support/staff/whatsapp/${id}`, {token: boss})).data?.messages ?? [];
  const lastBot = async (id, n) =>
    until(async () => {
      const m = await messagesOf(id);
      return m.filter((x) => x.dir === 'out').length >= n && m.filter((x) => x.dir === 'out').at(-1);
    });

  check(
    'Meta verification echoes the challenge',
    (await (
      await fetch(`${B}/support/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=c42`)
    ).text()) === 'c42',
  );
  check(
    'a webhook without the signature is refused',
    (
      await fetch(`${B}/support/whatsapp/webhook`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: '{}',
      })
    ).status === 400,
  );
  await inbound(wa, 'Hi', 'wamid.in1');
  await inbound(wa, 'Hi', 'wamid.in1'); // Meta sends again: stored once
  const chat = await until(async () => (await chatOf(wa))?.userId && chatOf(wa));
  check('the number is matched to its account', chat?.userId && chat.email, chat);
  const menu = await lastBot(chat?._id, 1);
  check('hi gets the greeting and the menu', /\*1\* My orders/.test(menu?.text ?? '') && menu.status === 'sent', menu);
  check('a message sent twice is kept once', (await messagesOf(chat?._id)).filter((m) => m.dir === 'in').length === 1);

  await inbound(wa, 'STOP', 'wamid.in2');
  await lastBot(chat?._id, 2);
  check(
    'STOP turns WhatsApp notices off',
    (await call('/auth/me/notice-prefs', {token: tok})).data?.whatsapp === false,
  );
  await inbound(wa, 'start', 'wamid.in3');
  await lastBot(chat?._id, 3);
  check('START turns them back on', (await call('/auth/me/notice-prefs', {token: tok})).data?.whatsapp === true);

  await inbound(wa, 'mera order kab aayega?', 'wamid.in4');
  const aiReply = await lastBot(chat?._id, 4);
  check('a question goes to Pirento AI (here off, so the fallback)', /MENU/.test(aiReply?.text ?? ''), aiReply);

  await inbound(wa, '7', 'wamid.in5');
  const handed = await lastBot(chat?._id, 5);
  const afterHand = await chatOf(wa);
  check(
    '7 hands the chat to a person, with a ticket',
    afterHand?.mode === 'staff' && afterHand.ticketNo && handed?.text.includes(`#${afterHand.ticketNo}`),
    {afterHand, handed},
  );
  const tickets = (await call('/support', {token: tok})).data;
  check(
    'the ticket is the customer’s, marked WhatsApp',
    tickets?.some((t) => t.ticketNo === afterHand?.ticketNo && t.via === 'whatsapp'),
  );
  await inbound(wa, 'Any update?', 'wamid.in6');
  await until(async () => (await messagesOf(chat?._id)).some((m) => m.text === 'Any update?'));
  check(
    'with the team, the bot stays quiet and the message joins the ticket',
    (await messagesOf(chat?._id)).filter((m) => m.dir === 'out').length === 5 &&
      (await call(`/support/${afterHand?.ticketId}`, {token: tok})).data?.messages.some(
        (m) => m.body === '[WhatsApp] Any update?',
      ),
  );
  check('a customer cannot open the inbox', (await call('/support/staff/whatsapp', {token: tok})).status === 403);
  const replied = (
    await call(`/support/staff/whatsapp/${chat?._id}/reply`, {
      method: 'POST',
      token: boss,
      body: {text: 'Filed today.'},
    })
  ).data;
  check('the team replies on WhatsApp', replied?.from === 'staff' && replied.status === 'sent', replied);
  check(
    'and the reply joins the ticket',
    (await call(`/support/${afterHand?.ticketId}`, {token: tok})).data?.messages.some(
      (m) => m.body === '[WhatsApp] Filed today.',
    ),
  );
  await call(`/support/staff/whatsapp/${chat?._id}/mode`, {method: 'POST', token: boss, body: {mode: 'bot'}});

  const stranger = '919000000009';
  await inbound(stranger, 'Hi', 'wamid.in7');
  const sChat = await until(() => chatOf(stranger));
  const sReply = await lastBot(sChat?._id, 1);
  check(
    'a number on no account is told how to link it',
    !sChat?.userId && /not on a Pirento account/.test(sReply?.text ?? ''),
    sReply,
  );

  const receipt = JSON.stringify({
    entry: [{changes: [{value: {statuses: [{id: replied?.waMessageId, status: 'read'}]}}]}],
  });
  await fetch(`${B}/support/whatsapp/webhook`, {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-hub-signature-256': sign(receipt)},
    body: receipt,
  });
  const read = await until(async () =>
    (await messagesOf(chat?._id)).find((m) => m.waMessageId === replied?.waMessageId && m.status === 'read'),
  );
  check('delivery receipts mark a message read', Boolean(read));

  await call('/support/staff/whatsapp-settings', {
    method: 'PUT',
    token: boss,
    body: {bot: false, ai: true, greeting: '', dailyAi: 30},
  });
  await inbound(stranger, 'Hello?', 'wamid.in8');
  await until(async () => (await messagesOf(sChat?._id)).some((m) => m.text === 'Hello?'));
  await new Promise((r) => setTimeout(r, 500));
  check(
    'with the bot off, nothing answers',
    (await messagesOf(sChat?._id)).filter((m) => m.dir === 'out').length === 1,
  );
  await call('/support/staff/whatsapp-settings', {
    method: 'PUT',
    token: boss,
    body: {bot: true, ai: true, greeting: '', dailyAi: 30},
  });
}
// ── Pirento AI learns; every message goes through one centre ────────────
{
  const tok = gIn.token;
  const until = async (fn, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      const v = await fn();
      if (v) return v;
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  };
  const correction = (body, token = boss) =>
    call('/ai/staff/ai/learning/correction', {method: 'POST', token, body: {scope: 'ticketReply', ...body}});
  check('a customer cannot teach the AI', (await correction({input: 'x', draft: 'a', final: 'b'}, tok)).status === 403);
  check(
    'a draft sent as it was teaches nothing',
    (await correction({input: 'Where is my GST?', draft: 'Filed today.', final: ' filed today. '})).data?.kept ===
      false,
  );
  check(
    'the team’s changed draft is kept as a proposed example',
    (await correction({input: 'Where is my GST?', draft: 'It is pending.', final: 'Filed today; ARN by email.'})).data
      ?.kept === true,
  );
  const proposed = (await call('/ai/staff/ai/learning?status=proposed', {token: boss})).data;
  const ex = proposed?.lessons.find((l) => l.source === 'correction' && l.output === 'Filed today; ARN by email.');
  check(
    'it waits for a person, with what the AI drafted',
    ex?.type === 'example' &&
      ex.scope === 'ticketReply' &&
      /It is pending/.test(ex.why) &&
      proposed.scopes.includes('chat'),
    proposed?.lessons,
  );
  const approvedEx = (
    await call(`/ai/staff/ai/learning/${ex?._id}`, {method: 'PATCH', token: boss, body: {status: 'approved'}})
  ).data;
  check(
    'approved, drafts learn from it',
    approvedEx?.status === 'approved' && approvedEx.decidedBy === 'boss@example.com',
  );
  const own = (
    await call('/ai/staff/ai/learning', {
      method: 'POST',
      token: boss,
      body: {scope: 'chat', type: 'note', title: 'GST filing time', text: 'GST registration takes 7 working days.'},
    })
  ).data;
  check('the team writes a lesson of its own, in use at once', own?.status === 'approved' && own.source === 'staff');
  const learning = (await call('/ai/staff/ai/learning?status=approved', {token: boss})).data;
  check(
    'approved lessons are counted',
    learning?.counts.approved >= 2 && Array.isArray(learning.work),
    learning?.counts,
  );
  check(
    'the learning run needs the AI',
    (await call('/ai/staff/ai/learning/run', {method: 'POST', token: boss})).status === 503,
  );

  check(
    'system messages keep their channels',
    (
      await call('/auth/staff/notices/vault.release', {
        method: 'PUT',
        token: boss,
        body: {channels: {dashboard: true, email: true, sms: false, whatsapp: true}},
      })
    ).status === 409,
  );
  const continueLog = (await call('/auth/staff/notices/log?event=bharat-id.continue', {token: boss})).data;
  check(
    'a continue link went through the centre and was logged, address masked',
    continueLog?.items.some((r) => r.channel === 'email' && r.status === 'sent' && /•••@/.test(r.to)),
    continueLog?.items.slice(0, 2),
  );
  const releaseLog = (await call('/auth/staff/notices/log?event=vault.release', {token: boss})).data;
  check(
    'the nominee’s text went through the centre too',
    releaseLog?.items.some((r) => r.channel === 'sms' && r.status === 'sent' && /•••••/.test(r.to)),
    releaseLog?.items.slice(0, 2),
  );

  check(
    'only superadmins send announcements',
    (
      await call('/auth/staff/notices/broadcasts', {
        method: 'POST',
        token: tok,
        body: {audience: 'staff', label: 'News', big: 'Hello', note: 'Hi'},
      })
    ).status === 403,
  );
  const b = (
    await call('/auth/staff/notices/broadcasts', {
      method: 'POST',
      token: boss,
      body: {
        audience: 'staff',
        label: 'Team news',
        big: 'New shipping desk',
        note: 'Parcels now ship by themselves.',
        link: '/admin/shipments',
      },
    })
  ).data;
  check('an announcement starts', b?.status === 'running' && b.total >= 1, b);
  const done = await until(async () =>
    (await call('/auth/staff/notices/broadcasts', {token: boss})).data?.find(
      (x) => x._id === b?._id && x.status === 'done',
    ),
  );
  check('and reaches every staff member', done?.sent === b?.total, done);
  check(
    'it is in their bell',
    (await call('/auth/me/notices', {token: boss})).data?.items.some(
      (n) => n.event === 'announcement' && n.big === 'New shipping desk',
    ),
  );
}
const gReq2 = (await call('/auth/otp/checkout/request', {method: 'POST', body: guestBody})).data;
const gAgain = (
  await call('/auth/otp/checkout/verify', {
    method: 'POST',
    body: {...guestBody, code: gReq2.devCode, acceptTerms: true},
  })
).data;
check('the same mobile opens the same account', gAgain?.user?.email === gEmail, gAgain);
const otherMobile = `6${String(Date.now()).slice(-9)}`;
const taken = {...guestBody, phone: otherMobile};
const tReq = (await call('/auth/otp/checkout/request', {method: 'POST', body: taken})).data;
check(
  'an email that has an account is not opened by another mobile',
  (await call('/auth/otp/checkout/verify', {method: 'POST', body: {...taken, code: tReq.devCode, acceptTerms: true}}))
    .error?.code === 'EMAIL_TAKEN',
);

// ── Contact form ────────────────────────────────────────────────────────
const enquiry = {
  name: 'Meera Iyer',
  email: `m${Date.now()}@example.com`,
  phone: '98765 43210',
  product: 'legal',
  service: 'gst-registration',
  message: 'I run a small bakery and need GST. What papers do I need?',
};
const sent = await call('/support/enquiries', {method: 'POST', body: enquiry});
check('anyone can send the contact form', sent.status === 201 && sent.data?.enquiryNo > 0, sent);
check(
  'a short message is refused',
  (await call('/support/enquiries', {method: 'POST', body: {...enquiry, message: 'hi'}})).status === 400,
);
check(
  'a bad phone is refused',
  (await call('/support/enquiries', {method: 'POST', body: {...enquiry, phone: '12345'}})).status === 400,
);
const bot = await call('/support/enquiries', {method: 'POST', body: {...enquiry, website: 'spam.example'}});
check('a bot is told it worked but nothing is kept', bot.status === 201 && !bot.data?.enquiryNo);
check('customers cannot read enquiries', (await call('/support/staff/enquiries', {token: user})).status === 403);
const inbox = (
  await call(`/support/staff/enquiries?product=legal&q=${encodeURIComponent(enquiry.email)}`, {token: boss})
).data;
const mineEnq = inbox?.find((e) => e.enquiryNo === sent.data?.enquiryNo);
check('the superadmin sees it, phone tidied', mineEnq?.phone === '+919876543210' && mineEnq.status === 'new', inbox);
check(
  'the bot’s message is not there',
  !inbox?.some((e) => e.email === enquiry.email && e.enquiryNo !== sent.data?.enquiryNo),
);
const handled = (
  await call(`/support/staff/enquiries/${mineEnq?._id}`, {
    method: 'PATCH',
    token: boss,
    body: {status: 'handled', note: 'Emailed the GST checklist'},
  })
).data;
check('marked handled with a note', handled?.status === 'handled' && handled.handledBy === 'boss@example.com', handled);
check(
  'handled ones leave the new list',
  !(await call('/support/staff/enquiries', {token: boss})).data?.some((e) => e._id === mineEnq?._id),
);

// ── Pirento AI: allowance, plans, knowledge, admin ─────────────────────
check('AI status gives the free allowance', (await call('/ai/status', {token: user})).data?.dailyLimit >= 0);
check(
  'only a superadmin changes AI settings',
  (await call('/ai/staff/ai/settings', {method: 'PUT', token: user, body: {on: true, freeDailyLimit: 5}})).status ===
    403,
);
await call('/ai/staff/ai/settings', {method: 'PUT', token: boss, body: {on: true, freeDailyLimit: 7}});
check('the free allowance follows admin', (await call('/ai/usage', {token: user})).data?.limit === 7);
const aiPlan = (
  await call('/ai/staff/ai/plans', {
    method: 'POST',
    token: boss,
    body: {name: 'Pro', price: 9900, dailyLimit: 200, months: 1},
  })
).data;
check('superadmin makes an AI plan', aiPlan?.name === 'Pro', aiPlan);
check(
  'plans are listed',
  (await call('/ai/plans', {token: user})).data?.plans?.some((p) => p._id === aiPlan._id),
);
const aiWalletBefore = (await call('/wallet', {token: user})).data.balance;
const bought = (await call(`/ai/plans/${aiPlan._id}/buy`, {method: 'POST', token: user})).data;
check('buy an AI plan from the wallet', bought?.dailyLimit === 200, bought);
check('paid once', (await call('/wallet', {token: user})).data.balance === aiWalletBefore - 9900);
await call(`/ai/plans/${aiPlan._id}/buy`, {method: 'POST', token: user});
check('a double click pays once', (await call('/wallet', {token: user})).data.balance === aiWalletBefore - 9900);
check('the plan raises the allowance', (await call('/ai/usage', {token: user})).data?.limit === 200);
// Pirento One: a client buys a plan from the wallet; with TDS on, the member gets their share less TDS after the wait.
{
  await call('/orders/staff/one/settings', {
    method: 'PUT',
    token: boss,
    body: {tds: {on: true, pct: 2, noPanPct: 20}, levels: [], bookingsPerDay: 20},
  });
  await call('/wallet/topup', {method: 'POST', token: oneClient, body: {amount: 99}});
  await call(`/ai/plans/${aiPlan._id}/buy`, {method: 'POST', token: oneClient});
  let invoiced = false;
  for (let i = 0; i < 40 && !invoiced; i++) {
    invoiced = ((await call('/orders/invoices/mine', {token: oneClient})).data ?? []).some((x) => x.product === 'ai');
    if (!invoiced) await new Promise((r) => setTimeout(r, 250));
  }
  const before = (await call('/wallet', {token: user})).data.balance;
  const now = await runOne(0);
  const held = (await call('/orders/partner/me', {token: user})).data?.sales?.find((r) => r.key === 'ai');
  const gross = Math.floor((9900 * 15) / 100);
  const tds = Math.floor((gross * 2) / 100);
  check(
    'a client’s wallet sale earns, held first',
    now.data?.made >= 1 && held?.status === 'held' && held.amount === gross && held.tds === tds,
    {now, held},
  );
  check('nothing is paid before the wait', (await call('/wallet', {token: user})).data.balance === before);
  await runOne(8);
  const after = (await call('/wallet', {token: user})).data.balance;
  check('after the wait the share less TDS reaches the wallet', after - before === gross - tds, {before, after});
  await runOne(9);
  check('a sale pays once', (await call('/wallet', {token: user})).data.balance === after);
  const st = (await call('/orders/partner/statement', {token: user})).data;
  check('the statement shows commission and TDS', st?.total.gross >= gross && st.total.tds >= tds, st?.total);
  const report = (await call('/orders/staff/one/tds', {token: boss})).data;
  check(
    'the TDS report names the PAN',
    report?.rows.some((r) => r.code === partner.code && r.pan === 'ABCDE1234F' && r.tds >= tds),
    report,
  );
  check('the TDS report is for finance', (await call('/orders/staff/one/tds', {token: staffToken})).status === 403);
  await call('/orders/staff/one/settings', {
    method: 'PUT',
    token: boss,
    body: {tds: {on: false, pct: 2, noPanPct: 20}, levels: [], bookingsPerDay: 20},
  });
}
// ── Invoices for what is paid from the wallet ──
{
  const salesOf = async (tok) => ((await call('/orders/invoices/mine', {token: tok})).data ?? []).filter((i) => i.ref);
  let mine = [];
  for (let i = 0; i < 40 && !mine.some((x) => x.product === 'ai'); i++) {
    mine = await salesOf(user);
    await new Promise((r) => setTimeout(r, 250));
  }
  const aiInvoices = mine.filter((i) => i.product === 'ai');
  check(
    'an AI plan bought from the wallet gets one invoice, however many clicks',
    aiInvoices.length === 1 && aiInvoices[0].ref.startsWith('ai-plan-') && aiInvoices[0].amounts.total === 9900,
    aiInvoices,
  );
  check(
    'the Intern place has its invoice too',
    mine.some((i) => i.product === 'intern' && i.ref.startsWith('intern-program-')),
  );
  const one = (await call(`/orders/invoices/${aiInvoices[0]?._id}`, {token: user})).data;
  check(
    'it opens in full, plain until its GST row is set, with no order number',
    one?.kind === 'plain' &&
      !one.orderId &&
      one.line.description.includes('Pirento AI') &&
      /^PIR\//.test(one.invoiceNo),
    one,
  );
  const stranger = await login(`s${Date.now()}@example.com`);
  check(
    'nobody else opens it',
    (await call(`/orders/invoices/${aiInvoices[0]?._id}`, {token: stranger})).status === 404,
  );
  check('finance does', (await call(`/orders/invoices/${aiInvoices[0]?._id}`, {token: boss})).status === 200);
  const rows = (await call('/orders/staff/invoices/settings', {token: boss})).data?.products ?? [];
  check(
    'invoice settings list every sale, wallet ones included',
    ['legal', 'giftox', 'ai', 'intern', 'one', 'green-credits', 'bharat-id'].every((k) =>
      rows.some((r) => r.product === k),
    ),
    rows.map((r) => r.product),
  );
  await call('/orders/staff/invoices/settings/products/ai', {
    method: 'PUT',
    token: boss,
    body: {code: '998431', rate: 18},
  });
  check(
    'and each takes its own SAC code and rate',
    (await call('/orders/staff/invoices/settings', {token: boss})).data?.products.find((r) => r.product === 'ai')
      ?.code === '998431',
  );
  check(
    'admin finds it by its ref',
    (await call(`/orders/staff/invoices?q=${encodeURIComponent(aiInvoices[0]?.ref ?? 'x')}`, {token: boss})).data?.items
      .length === 1,
  );
  check(
    'wallet sales lists stay internal',
    (await call('/wallet/internal/sales', {method: 'POST', token: user, body: {}})).status === 404,
  );
}
check(
  'auto-renew can be switched on for the running plan',
  (await call('/ai/plans/auto-renew', {method: 'PUT', token: user, body: {on: true}})).data?.autoRenew === true &&
    (await call('/ai/usage', {token: user})).data?.plan?.autoRenew === true,
);
check('memory starts off', (await call('/ai/memory', {token: user})).data?.on === false);
check(
  'memory keeps what the person writes',
  (await call('/ai/memory', {method: 'PUT', token: user, body: {on: true, notes: ['My company is Asha Foods']}})).data
    ?.notes?.length === 1,
);
check(
  'memory has a limit',
  (await call('/ai/memory', {method: 'PUT', token: user, body: {on: true, notes: Array(11).fill('x')}})).status === 400,
);
const note = (
  await call('/ai/staff/ai/knowledge', {
    method: 'POST',
    token: boss,
    body: {title: 'Refund timing', body: 'Card refunds reach the bank in 5 to 7 working days.', published: true},
  })
).data;
check('a knowledge note is saved', Boolean(note?._id), note);
check('customers cannot edit knowledge', (await call('/ai/staff/ai/knowledge', {token: user})).status === 403);
const aiOverview = (await call('/ai/staff/ai/overview', {token: boss})).data;
check('AI overview counts the plan', aiOverview?.subscribers >= 1 && aiOverview.freeDailyLimit === 7, aiOverview);
check(
  'rating needs your own chat',
  (
    await call('/ai/chats/000000000000000000000000/feedback', {
      method: 'POST',
      token: user,
      body: {index: 1, rating: 'up'},
    })
  ).status === 404,
);
check(
  'reply drafts need the AI',
  (
    await call('/ai/staff/ai/draft-reply', {
      method: 'POST',
      token: boss,
      body: {subject: 'Refund', messages: [{from: 'customer', body: 'Where is my refund?'}]},
    })
  ).status === 503,
);
check(
  'customers cannot ask for drafts',
  (
    await call('/ai/staff/ai/draft-reply', {
      method: 'POST',
      token: user,
      body: {subject: 'x', messages: [{from: 'customer', body: 'x'}]},
    })
  ).status === 403,
);
check(
  'a product the assistant does not know is refused',
  (await call('/ai/chats/new/messages', {method: 'POST', token: user, body: {content: 'hi', product: 'nope'}}))
    .status === 400,
);
check(
  'an unknown AI tool is not found',
  (await call('/ai/assist/nope', {method: 'POST', token: user, body: {}})).status === 404,
);
check(
  'AI tools check their input first',
  (await call('/ai/assist/recommend', {method: 'POST', token: user, body: {need: 'x'}})).status === 400,
);
check(
  'AI tools wait for the key',
  (
    await call('/ai/assist/recommend', {
      method: 'POST',
      token: user,
      body: {need: 'register my company', product: 'legal'},
    })
  ).status === 503,
);
check(
  'the Bharat ID helper takes a step, never values',
  (await call('/ai/assist/idHelp', {method: 'POST', token: user, body: {step: 'not-a-step'}})).status === 400,
);
check(
  'staff AI tools are for staff',
  (await call('/ai/assist/impactStory', {method: 'POST', token: user, body: {facts: 'Planted 100 trees in Ajmer'}}))
    .status === 403,
);
check(
  'the admin assistant waits for the key too',
  (await call('/ai/assist/adminAnswer', {method: 'POST', token: boss, body: {question: 'How many orders are late?'}}))
    .status === 503,
);
check(
  'reviewers see warning signs',
  Array.isArray((await call(`/identity/staff/${app1._id}/flags`, {token: boss})).data),
);
check('customers do not', (await call(`/identity/staff/${app1._id}/flags`, {token: user})).status === 403);
// Back to the default, so the next run starts where a fresh database does.
await call('/ai/staff/ai/settings', {method: 'PUT', token: boss, body: {on: true, freeDailyLimit: 30}});
check(
  'account summaries stay internal',
  (await call('/wallet/internal/assistant', {method: 'POST', token: user, body: {userId: 'x'}})).status === 404,
);

// ── AI ──────────────────────────────────────────────────────────────────
const ai = (await call('/ai/status', {token: user})).data;
if (ai?.enabled) console.log('note: ANTHROPIC_API_KEY is set; skipping the AI-off check');
else
  check(
    'AI off without a key',
    (await call('/ai/chats/new/messages', {method: 'POST', token: user, body: {content: 'hi'}})).status === 503,
  );
check('AI needs sign-in', (await call('/ai/status')).status === 401);

// ── Notifications to the right people: security, the team's queues, tickets ─────────────────────
{
  const until = async (fn, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      const v = await fn();
      if (v) return v;
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  };
  const bellOf = async (tok, event) => (await call(`/auth/me/notices?event=${event}`, {token: tok})).data?.items ?? [];
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const signIn = async (email, ua) => {
    const headers = ua ? {'user-agent': ua} : {};
    const {data} = await call('/auth/otp/request', {method: 'POST', body: {email}, headers});
    return (
      await call('/auth/otp/verify', {method: 'POST', headers, body: {email, code: data.devCode, acceptTerms: true}})
    ).data.token;
  };

  const email = `n${Date.now()}@example.com`;
  const first = await signIn(email);
  await signIn(email); // the same browser again: nothing to tell
  await signIn(email, IPHONE);
  const seen = await until(async () =>
    (await bellOf(first, 'account.signin')).find((n) => n.big === 'Safari on iPhone'),
  );
  check('a sign-in from a new browser is told, by name', seen?.label === 'New sign-in', seen);
  check('a known browser is not', (await bellOf(first, 'account.signin')).length === 1);

  await call('/auth/me/password', {method: 'PATCH', token: first, body: {current: '', next: 'a-new-pass-123'}});
  check(
    'a changed password is told',
    Boolean(await until(async () => (await bellOf(first, 'account.changed')).length === 1)),
  );

  // A paid order nobody has taken waits in the team's bells, and leaves them once someone takes it.
  await call('/wallet/topup', {method: 'POST', token: first, body: {amount: 5000}});
  const o = (await call('/orders', {method: 'POST', token: first, body: {serviceSlug: 'gst-registration', intake}}))
    .data;
  await call(`/orders/${o._id}/pay/wallet`, {method: 'POST', token: first});
  const queued = await until(async () =>
    (await bellOf(boss, 'staff.order-new')).find((n) => n.label === `Order #${o.orderNo}`),
  );
  check(
    'a new paid order rings the team, with its link',
    queued?.big === 'New order' && queued.link === `/orders/${o._id}`,
    queued,
  );
  const me = (await call('/auth/me', {token: boss})).data;
  await call(`/orders/staff/${o._id}/assign`, {
    method: 'PATCH',
    token: boss,
    body: {assignee: {id: me._id, email: me.email}},
  });
  check(
    'taking it clears it from the bells',
    Boolean(
      await until(async () => !(await bellOf(boss, 'staff.order-new')).some((n) => n.label === `Order #${o.orderNo}`)),
    ),
  );
  await call(`/orders/${o._id}/messages`, {method: 'POST', token: first, body: {body: 'Here is my PAN card'}});
  check(
    'the customer writing tells the staffer on it',
    Boolean(
      await until(async () =>
        (await bellOf(boss, 'staff.reply')).some((n) => n.label === `Order #${o.orderNo}` && /PAN/.test(n.note)),
      ),
    ),
  );
  await call(`/orders/staff/${o._id}/message`, {method: 'POST', token: boss, body: {note: 'Your draft is ready'}});
  check(
    'a team message is its own kind of notice',
    Boolean(await until(async () => (await bellOf(first, 'order.message')).some((n) => /draft is ready/.test(n.note)))),
  );

  // Saved replies: the team saves one, lists it, removes it; customers get none.
  const tpl = await call('/support/staff/templates', {
    method: 'POST',
    token: boss,
    body: {title: 'Refund timing', body: 'Refunds reach your bank in 5-7 working days.'},
  });
  check(
    'the team saves a reply template',
    tpl.status === 201 &&
      (await call('/support/staff/templates', {token: boss})).data?.some((t) => t._id === tpl.data._id),
  );
  check('customers see no saved replies', (await call('/support/staff/templates', {token: first})).status === 403);
  check(
    'a saved reply is removed',
    (await call(`/support/staff/templates/${tpl.data?._id}`, {method: 'DELETE', token: boss})).status === 200,
  );

  // Tickets: the queue, the answer, a callback, closing.
  const t = (
    await call('/support', {
      method: 'POST',
      token: first,
      body: {subject: 'Money taken twice', message: 'Please check', priority: 'high'},
    })
  ).data;
  const urgent = await until(async () =>
    (await bellOf(boss, 'staff.ticket-urgent')).find((n) => n.label === `Ticket #${t.ticketNo}`),
  );
  check('a high-priority ticket reaches the support team as urgent', urgent?.big === 'High priority', urgent);
  await call(`/support/${t._id}/messages`, {method: 'POST', token: boss, body: {body: 'We are looking now'}});
  check(
    'answering takes it out of the queue',
    Boolean(
      await until(
        async () => !(await bellOf(boss, 'staff.ticket-urgent')).some((n) => n.label === `Ticket #${t.ticketNo}`),
      ),
    ),
  );
  const at = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const cb = await call(`/support/${t._id}/callback`, {method: 'PATCH', token: boss, body: {at}});
  check('the team sets a callback time', cb.data?.callbackAt === at, cb);
  check(
    'a callback in the past is refused',
    (await call(`/support/${t._id}/callback`, {method: 'PATCH', token: boss, body: {at: '2020-01-01T00:00:00Z'}}))
      .status === 400,
  );
  check(
    'customers cannot set callbacks',
    (await call(`/support/${t._id}/callback`, {method: 'PATCH', token: first, body: {at}})).status === 404,
  );
  check(
    'the customer hears when they will be called',
    Boolean(await until(async () => (await bellOf(first, 'ticket.callback')).some((n) => /^We call at/.test(n.big)))),
  );
  await call(`/support/${t._id}/close`, {method: 'POST', token: boss});
  check(
    'closing by the team is told to the customer',
    Boolean(await until(async () => (await bellOf(first, 'ticket.closed')).length === 1)),
  );

  // Who can do what: a new staffer is told to the superadmins.
  const sid = `n${Date.now().toString(36)}`;
  await call('/auth/admin/staff', {
    method: 'POST',
    token: boss,
    body: {staffId: sid, email: `${sid}@example.com`, role: 'support', password: 'a-long-pass-1234'},
  });
  check(
    'a new staff member reaches the superadmins',
    Boolean(await until(async () => (await bellOf(boss, 'staff.security')).some((n) => n.note.startsWith(sid)))),
  );

  const ev = (await call('/auth/staff/notices', {token: boss})).data?.events ?? [];
  check(
    'admin sees who each event is for',
    ev.find((e) => e.id === 'staff.order-new')?.area === 'orders' &&
      ev.find((e) => e.id === 'business.credit')?.business === true &&
      ev.find((e) => e.id === 'system.alert')?.critical === true,
  );
  check(
    'team events never text the team',
    ev.filter((e) => e.staff && !e.critical).every((e) => !e.channels.sms && !e.channels.whatsapp),
  );
}

// ── Pirento Capital ─────────────────────────────────────────────────────
// Two Bharat ID holders: a shop owner and a customer. The shop finds the customer, the customer reads out the
// OTP, the shop adds udhar, the customer approves with the PIN; the month-end bill is signed and collected from
// the wallet, the shop is paid less the fee; an unpaid bill becomes a default that suspends the ID until paid.
let caHolder; // a CA with an issued Bharat ID, for Pirento Black's professionals below
{
  const CAPITAL = process.env.CAPITAL_URL ?? 'http://127.0.0.1:4011';
  const until = async (fn, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      const v = await fn();
      if (v) return v;
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  };
  const capJobs = (at) =>
    fetch(CAPITAL + '/internal/run-jobs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-internal-key': process.env.INTERNAL_KEY ?? 'dev-only-internal-key',
      },
      body: JSON.stringify({at: at.toISOString()}),
    }).then((r) => r.json());
  const DIGIO_URL = process.env.DIGIO_STANDIN ?? 'http://127.0.0.1:4090';
  const standin = (path, body) =>
    fetch(DIGIO_URL + path, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify(body),
    });
  const PIN = '271828';
  const DOB = '1988-03-04'; // the holders' birth date; approvals take it with the PIN
  const n = String(Date.now()).slice(-6);
  async function holder(tag, name, mobile) {
    const email = `cap-${tag}-${Date.now()}@example.com`;
    const token = await login(email);
    const aadhaar = `3${n}${{shop: '1234', cust: '5678', ca: '9012'}[tag]}`.slice(0, 11);
    const s = {
      contact: {mobile},
      personal: {fullName: name, fatherName: 'Mohan Lal', dob: '1988-03-04', gender: 'Male'},
      documents: {
        pan: `ABCDE${n.slice(0, 4)}${{shop: 'F', cust: 'G', ca: 'H'}[tag]}`,
        aadhaar: aadhaar + verhoeffCheckDigit(aadhaar),
      },
      address: {line: '4 Station Road', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001'},
      work: {occupation: 'Self-employed', income: '₹5–10 lakh'},
      bank: {bankName: 'SBI', account: '223456789012', ifsc: 'SBIN0001234'},
      nominee: {
        nomineeName: 'Mohan Lal',
        nomineeRelation: 'Father',
        nomineeMobile: '9876511111',
        emergencyName: 'Sita Devi',
        emergencyMobile: '9876522222',
      },
    };
    for (const [k, v] of Object.entries(s)) await call(`/identity/draft/${k}`, {method: 'PUT', token, body: v});
    const k = (await call('/identity/kyc/start', {method: 'POST', token})).data;
    await fetch(DIGIO_URL + `/__test/kyc/${k.kycId}`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: '{"status":"approved"}',
    });
    await call('/identity/kyc/refresh', {method: 'POST', token});
    const sg = (await call('/identity/sign/start', {method: 'POST', token})).data;
    await standin(`/__test/doc/${sg.docId}`, {status: 'completed'});
    await call('/identity/sign/refresh', {method: 'POST', token});
    await call('/identity/pin', {method: 'PUT', token, body: {pin: PIN}});
    const app = (await call('/identity/submit', {method: 'POST', token})).data;
    const ok = (await call(`/identity/staff/${app?._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}}))
      .data;
    return {token, email, bharatId: ok?.bharatId, id: (await call('/auth/me', {token})).data?._id};
  }
  const shop = await holder('shop', 'Ramesh Gupta', '9876533333');
  const cust = await holder('cust', 'Kavita Singh', '9876544444');
  caHolder = await holder('ca', 'Asha Verma', '9876555555');
  check('capital: both hold a Bharat ID', /^\d{10}$/.test(shop.bharatId ?? '') && /^\d{10}$/.test(cust.bharatId ?? ''));

  const me0 = (await call('/capital/me', {token: cust.token})).data;
  check(
    'capital: a profile with a score, stage and limit',
    me0?.profile.score > 300 && me0.profile.stage <= 4 && me0.profile.limit > 0,
    me0?.profile,
  );
  check('capital: bureau is expected', me0?.profile.bureau === 'expected');

  check(
    'capital: only approved shops look people up',
    (
      await call('/capital/shop/lookup', {
        method: 'POST',
        token: shop.token,
        body: {by: 'bharatId', value: cust.bharatId},
      })
    ).error?.code === 'NOT_A_SHOP',
  );
  const bizPan = `PQRST${n.slice(0, 4)}K`;
  const company = {
    legalName: 'Gupta Traders',
    shopName: 'Gupta General Store',
    businessType: 'Proprietorship',
    category: 'Kirana',
    gstin: `09${bizPan}1Z5`,
    pan: bizPan,
    address: '4 Station Road, Charbagh',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226001',
    contactName: 'Ramesh Gupta',
    phone: '9876533333',
    email: shop.email,
  };
  // The request comes from the public page, with no sign-in, as for Bharat ID for Business.
  const ask = (body) => call('/capital/business/requests', {method: 'POST', body});
  check('capital: a request needs the terms', (await ask(company)).status === 400);
  check(
    'capital: the GSTIN must hold the business PAN',
    /inside your GSTIN/.test((await ask({...company, pan: 'ZZZZZ9999Z', acceptTerms: true})).error?.message ?? ''),
  );
  check(
    'capital: the GSTIN state must match',
    /another state/.test((await ask({...company, state: 'Delhi', acceptTerms: true})).error?.message ?? ''),
  );
  check('capital: a business asks from the public page', (await ask({...company, acceptTerms: true})).status === 201);
  check(
    'capital: one request per GSTIN',
    (await ask({...company, email: 'other@example.com', acceptTerms: true})).error?.code === 'GSTIN_TAKEN',
  );
  const queued = (await call(`/capital/staff/merchants?status=requested&q=${company.gstin}`, {token: boss})).data?.[0];
  check('capital: the team sees the request', queued?.legalName === 'Gupta Traders' && !queued.userId, queued);
  check(
    'capital: a customer cannot approve businesses',
    (
      await call(`/capital/staff/merchants/${queued?._id}`, {
        method: 'PATCH',
        token: cust.token,
        body: {action: 'approve'},
      })
    ).status === 403,
  );
  const invited = (
    await call(`/capital/staff/merchants/${queued?._id}`, {method: 'PATCH', token: boss, body: {action: 'approve'}})
  ).data;
  check(
    'capital: approving the request finds the owner’s account and sends a sign-in link',
    invited?.status === 'invited' && invited.userId === shop.id && /\/continue\?token=/.test(invited.devLink ?? ''),
    invited,
  );
  const base = {...company, consent: true};
  check(
    'capital: the live review needs the terms',
    (await call('/capital/shop/apply', {method: 'POST', token: shop.token, body: {...base, consent: false}})).status ===
      400,
  );
  const applied = await call('/capital/shop/apply', {method: 'POST', token: shop.token, body: base});
  check(
    'capital: the owner sends it for the live review with their Bharat ID',
    applied.data?.status === 'live_review' && applied.data.owner?.bharatId === shop.bharatId,
    applied,
  );
  check(
    'capital: details can change until the team decides',
    (await call('/capital/shop/apply', {method: 'POST', token: shop.token, body: {...base, category: 'Grocery'}})).data
      ?.category === 'Grocery',
  );
  check(
    'capital: staff approve it live',
    (await call(`/capital/staff/merchants/${queued?._id}`, {method: 'PATCH', token: boss, body: {action: 'approve'}}))
      .data?.status === 'approved',
  );
  check(
    'capital: an approved business’s details are locked',
    (await call('/capital/shop/apply', {method: 'POST', token: shop.token, body: base})).error?.code ===
      'ALREADY_JOINED',
  );
  // A business starts a Bharat ID for a customer at the shop; the team issues it as any other.
  check(
    'capital: only businesses start Bharat IDs at a shop',
    (await call('/capital/shop/enrol', {token: cust.token})).error?.code === 'NOT_A_SHOP',
  );
  const walkIn = `walkin-${Date.now()}@example.com`;
  const walkMobile = `98765${n.slice(-5)}`;
  check(
    'capital: a shop needs the customer’s code to start',
    (
      await call('/capital/shop/enrol', {
        method: 'POST',
        token: shop.token,
        body: {email: walkIn, name: 'Sunita Devi', mobile: walkMobile, code: '000000', agreed: true},
      })
    ).status >= 400,
  );
  const walkCode = (
    await call('/capital/shop/enrol/code', {method: 'POST', token: shop.token, body: {mobile: walkMobile}})
  ).data;
  check('capital: a code goes to the customer’s mobile', /\d{6}/.test(walkCode?.devCode ?? ''), walkCode);
  const started = (
    await call('/capital/shop/enrol', {
      method: 'POST',
      token: shop.token,
      body: {email: walkIn, name: 'Sunita Devi', mobile: walkMobile, code: walkCode?.devCode, agreed: true},
    })
  ).data;
  check(
    'capital: with the code read out, the shop starts a Bharat ID',
    started?.email === walkIn && started.status === 'draft',
    started,
  );
  for (const [k2, v] of Object.entries({
    personal: {fullName: 'Sunita Devi', fatherName: 'Ram Prasad', dob: '1992-07-08', gender: 'Female'},
  }))
    await call(`/capital/shop/enrol/${started?._id}/draft/${k2}`, {method: 'PUT', token: shop.token, body: v});
  check(
    'capital: the shop fills the steps with them',
    (await call('/capital/shop/enrol', {token: shop.token})).data?.find((d) => d._id === started?._id)?.name ===
      'Sunita Devi',
  );
  check(
    'capital: the Aadhaar check waits for every step',
    (await call(`/capital/shop/enrol/${started?._id}/aadhaar/start`, {method: 'POST', token: shop.token})).error
      ?.code === 'INCOMPLETE',
  );
  const walkAadhaar = `4${n}9876`.slice(0, 11);
  for (const [k2, v] of Object.entries({
    documents: {pan: `WALKN${n.slice(0, 4)}Q`, aadhaar: walkAadhaar + verhoeffCheckDigit(walkAadhaar)},
    address: {line: '9 Aminabad', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226018'},
    work: {occupation: 'Salaried', income: '₹5–10 lakh'},
    bank: {bankName: 'SBI', account: '323456789012', ifsc: 'SBIN0001234'},
    nominee: {
      nomineeName: 'Ram Prasad',
      nomineeRelation: 'Father',
      nomineeMobile: '9876588888',
      emergencyName: 'Geeta Devi',
      emergencyMobile: '9876599999',
    },
  }))
    await call(`/capital/shop/enrol/${started?._id}/draft/${k2}`, {method: 'PUT', token: shop.token, body: v});
  check(
    'capital: no video KYC at the shop',
    (await call(`/capital/shop/enrol/${started?._id}/kyc/start`, {method: 'POST', token: shop.token})).status === 404,
  );
  const shopAadhaar = (
    await call(`/capital/shop/enrol/${started?._id}/aadhaar/start`, {method: 'POST', token: shop.token})
  ).data;
  check('capital: the Aadhaar OTP check opens on Digio at the shop', /^KID/.test(shopAadhaar?.id ?? ''), shopAadhaar);
  await standin(`/__test/kyc/${shopAadhaar?.id}`, {status: 'approved'});
  check(
    'capital: the Aadhaar check is recorded',
    (await call(`/capital/shop/enrol/${started?._id}/aadhaar/check`, {method: 'POST', token: shop.token})).data
      ?.aadhaarStatus === 'passed',
  );
  // The customer, on their own phone: signs the declaration, sets the PIN, submits.
  const walk = await login(walkIn);
  const wSign = (await call('/identity/sign/start', {method: 'POST', token: walk})).data;
  await standin(`/__test/doc/${wSign?.docId}`, {status: 'completed'});
  await call('/identity/sign/refresh', {method: 'POST', token: walk});
  await call('/identity/pin', {method: 'PUT', token: walk, body: {pin: PIN}});
  const wApp = (await call('/identity/submit', {method: 'POST', token: walk})).data;
  check('capital: they submit without a video KYC', wApp?.status === 'submitted', wApp);
  const wIssued = (
    await call(`/identity/staff/${wApp?._id}`, {method: 'PATCH', token: boss, body: {decision: 'approve'}})
  ).data;
  check(
    'capital: the team issues a Basic Bharat ID',
    wIssued?.status === 'approved' && wIssued.level === 'basic',
    wIssued,
  );
  const wMe = (await call('/capital/me', {token: walk})).data;
  check(
    'capital: a Basic Bharat ID is held to the Basic limit',
    wMe?.profile.limit <= 500000 && wMe.profile.factors.some((f) => /video KYC/.test(f.text)),
    wMe?.profile,
  );
  const wLook = (
    await call('/capital/p2p/lookup', {method: 'POST', token: walk, body: {by: 'bharatId', value: shop.bharatId}})
  ).data;
  const wVer = (
    await call('/capital/p2p/verify', {
      method: 'POST',
      token: walk,
      body: {checkId: wLook?.checkId, code: wLook?.devCode},
    })
  ).data;
  check(
    'capital: a Basic Bharat ID cannot give P2P udhar',
    (
      await call('/capital/p2p', {
        method: 'POST',
        token: walk,
        body: {
          checkId: wVer?.checkId,
          amountRupees: 100,
          dueOn: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
        },
      })
    ).error?.code === 'NEEDS_FULL_ID',
  );
  // Later, the video KYC on their own phone, then the team's check: Full, same number.
  const up = (await call('/identity/upgrade/kyc/start', {method: 'POST', token: walk})).data;
  await standin(`/__test/kyc/${up?.kycId}`, {status: 'approved'});
  check(
    'capital: their video KYC goes to the team',
    (await call('/identity/upgrade/kyc/refresh', {method: 'POST', token: walk})).data?.waiting === true &&
      (await call('/identity/staff/upgrades', {token: boss})).data?.some((d) => d._id === wApp?._id),
  );
  const full = (
    await call(`/identity/staff/${wApp?._id}/upgrade`, {method: 'PATCH', token: boss, body: {decision: 'approve'}})
  ).data;
  check(
    'capital: the team makes it Full, same number',
    full?.level === 'full' && full.bharatId === wIssued?.bharatId,
    full,
  );
  check(
    'capital: the team sees who started it',
    (await call('/identity/staff/enrol', {token: boss})).data?.some(
      (d) => d.email === walkIn && /Gupta General Store/.test(d.enrolledBy?.email ?? ''),
    ),
  );

  // The customer gets ready: credit insurance bought through Capital, then the yearly agreement on Digio.
  await call('/wallet/staff/adjust', {
    method: 'POST',
    token: boss,
    body: {key: crypto.randomUUID(), userId: cust.id, type: 'credit', amount: 1000, reason: 'Capital test'},
  });
  check(
    'capital: the agreement needs insurance first',
    (await call('/capital/agreement', {method: 'POST', token: cust.token})).error?.code === 'NEEDS_INSURANCE',
  );
  async function getReady(who) {
    const q = (await call('/capital/insurance/quote?coverRupees=10000', {token: who.token})).data;
    const policy = (
      await call('/capital/insurance', {
        method: 'POST',
        token: who.token,
        body: {quoteId: q?.quoteId, pin: PIN, dob: DOB},
      })
    ).data;
    const sent = (await call('/capital/agreement', {method: 'POST', token: who.token})).data;
    await standin(`/__test/doc/${sent?.id}`, {status: 'completed'});
    const signed = (await call('/capital/agreement/check', {method: 'POST', token: who.token})).data;
    return {q, policy, sent, signed};
  }
  const custBalance0 = (await call('/wallet', {token: cust.token})).data.balance;
  const ready = await getReady(cust);
  check('capital: a quote from the insurer', ready.q?.premium === 10000 && ready.q.cover === 1000000, ready.q);
  check(
    'capital: the policy is issued',
    ready.policy?.status === 'active' && /^CI-/.test(ready.policy.policyNo ?? ''),
    ready.policy,
  );
  check(
    'capital: the premium came from the wallet',
    (await call('/wallet', {token: cust.token})).data.balance === custBalance0 - 10000,
  );
  check('capital: the agreement is sent for eSign', /^DID/.test(ready.sent?.id ?? ''), ready.sent);
  check('capital: signed, the agreement is in force', ready.signed?.signed === true);
  const meA = (await call('/capital/me', {token: cust.token})).data;
  check(
    'capital: in force for a year with the limit',
    meA?.agreement?.limit > 0 &&
      new Date(meA.agreement.endsAt) - new Date(meA.agreement.startsAt) > 360 * 86_400_000 &&
      meA.canSign === false,
    meA?.agreement,
  );
  check(
    'capital: one agreement at a time',
    (await call('/capital/agreement', {method: 'POST', token: cust.token})).error?.code === 'AGREEMENT_ACTIVE',
  );

  const look = (
    await call('/capital/shop/lookup', {
      method: 'POST',
      token: shop.token,
      body: {by: 'bharatId', value: cust.bharatId},
    })
  ).data;
  check('capital: a code goes to the customer', look?.checkId && look.devCode, look);
  check(
    'capital: a wrong code is refused',
    (
      await call('/capital/shop/verify', {
        method: 'POST',
        token: shop.token,
        body: {checkId: look?.checkId, code: '000000'},
      })
    ).status >= 400,
  );
  const joined = (
    await call('/capital/shop/verify', {
      method: 'POST',
      token: shop.token,
      body: {checkId: look?.checkId, code: look?.devCode},
    })
  ).data;
  check(
    'capital: after the OTP the shop sees a tokenized profile only',
    joined?.profile.name === 'K*** S***' &&
      /•/.test(joined.profile.mobile) &&
      !JSON.stringify(joined).includes(cust.bharatId) &&
      joined.profile.safeUpTo > 0,
    joined,
  );
  const link = joined?.linkId;
  const quote = (
    await call(`/capital/shop/customers/${link}/quote`, {method: 'POST', token: shop.token, body: {amountRupees: 100}})
  ).data;
  check('capital: a quote gives the stage for the amount', quote?.quote?.ok === true && quote.quote.stage >= 1, quote);
  check(
    'capital: more than is safe is refused',
    (
      await call(`/capital/shop/customers/${link}/entries`, {
        method: 'POST',
        token: shop.token,
        body: {amountRupees: joined.profile.safeUpTo / 100 + 1},
      })
    ).error?.code === 'OVER_LIMIT',
  );
  const entry = (
    await call(`/capital/shop/customers/${link}/entries`, {
      method: 'POST',
      token: shop.token,
      body: {amountRupees: 1200, note: 'Rice and dal'},
    })
  ).data;
  check('capital: udhar waits for the customer', entry?.status === 'pending', entry);
  check(
    'capital: the PIN alone does not approve',
    (
      await call(`/capital/entries/${entry?._id}/decide`, {
        method: 'POST',
        token: cust.token,
        body: {decision: 'approve', pin: '111111'},
      })
    ).status >= 400,
  );
  check(
    'capital: a wrong date of birth does not approve',
    (
      await call(`/capital/entries/${entry?._id}/decide`, {
        method: 'POST',
        token: cust.token,
        body: {decision: 'approve', pin: PIN, dob: '1990-01-01'},
      })
    ).error?.code === 'PIN_WRONG',
  );
  check(
    'capital: a small amount is not an Aadhaar approval',
    (
      await call('/capital/approvals/aadhaar', {
        method: 'POST',
        token: cust.token,
        body: {kind: 'entry', id: entry?._id},
      })
    ).status === 400,
  );
  check(
    'capital: the customer approves with the PIN',
    (
      await call(`/capital/entries/${entry?._id}/decide`, {
        method: 'POST',
        token: cust.token,
        body: {decision: 'approve', pin: PIN, dob: DOB},
      })
    ).data?.status === 'approved',
  );
  check(
    'capital: approved once',
    (
      await call(`/capital/entries/${entry?._id}/decide`, {
        method: 'POST',
        token: cust.token,
        body: {decision: 'approve', pin: PIN, dob: DOB},
      })
    ).status === 404,
  );
  const me1 = (await call('/capital/me', {token: cust.token})).data;
  check('capital: the limit in use went up', me1?.profile.used === 120000, me1?.profile);

  // The month-end job, as at the start of next month in India.
  const [y, mo] = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7).split('-').map(Number);
  const nextMonth = new Date(
    `${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}-01T01:00:00+05:30`,
  );
  await capJobs(nextMonth);
  const bill = (await call('/capital/me', {token: cust.token})).data?.bills.find((b) => b.mine && b.kind === 'shop');
  check('capital: one bill for the month', bill?.total === 120000 && bill.status === 'open' && bill.fee === 1200, bill);
  await capJobs(nextMonth);
  check(
    'capital: the job never makes it twice',
    (await call('/capital/me', {token: cust.token})).data?.bills.filter((b) => b.mine).length === 1,
  );
  const doc = (await call(`/capital/bills/${bill?._id}`, {token: cust.token})).data;
  check(
    'capital: the bill document lists the entry',
    doc?.lines.some((l) => l.includes('Rice and dal')),
    doc,
  );
  // Above the team's amount, an approval takes an Aadhaar OTP: lower it for this bill, then put it back.
  const capSettings = (await call('/capital/staff/settings', {token: boss})).data;
  const {_id: _s, createdAt: _c, updatedAt: _u, __v: _v, ...plainSettings} = capSettings;
  await call('/capital/staff/settings', {method: 'PUT', token: boss, body: {...plainSettings, aadhaarAbove: 50000}});
  check(
    'capital: a big approval refuses the PIN',
    (await call(`/capital/bills/${bill?._id}/sign`, {method: 'POST', token: cust.token, body: {pin: PIN, dob: DOB}}))
      .error?.code === 'NEEDS_AADHAAR',
  );
  const aCheck = (
    await call('/capital/approvals/aadhaar', {method: 'POST', token: cust.token, body: {kind: 'bill', id: bill?._id}})
  ).data;
  check('capital: an Aadhaar OTP check opens on Digio', /^KID/.test(aCheck?.id ?? ''), aCheck);
  check(
    'capital: not passed yet, not signed',
    (await call(`/capital/bills/${bill?._id}/sign`, {method: 'POST', token: cust.token, body: {}})).error?.code ===
      'AADHAAR_NOT_PASSED',
  );
  await standin(`/__test/kyc/${aCheck?.id}`, {status: 'approved'});
  check(
    'capital: signed with the Aadhaar OTP',
    (await call(`/capital/bills/${bill?._id}/sign`, {method: 'POST', token: cust.token, body: {}})).data?.status ===
      'signed',
  );
  await call('/capital/staff/settings', {method: 'PUT', token: boss, body: plainSettings});

  // Due date: the wallet is short, so it fails and is tried again; after the grace days it is a default.
  const due = new Date(new Date(bill.dueAt).getTime() + 3_600_000);
  await capJobs(due);
  const short = (await call('/capital/me', {token: cust.token})).data?.bills.find((b) => b._id === bill._id);
  check('capital: a short wallet leaves it unpaid', short?.status === 'signed' && short.tries === 1, short);
  await capJobs(new Date(new Date(bill.dueAt).getTime() + 8 * 86_400_000));
  const after = (await call('/capital/me', {token: cust.token})).data;
  check(
    'capital: unpaid past the days is a default',
    after?.bills.find((b) => b._id === bill._id)?.status === 'defaulted',
  );
  check('capital: the default forces stage 5', after?.profile.stage === 5 && after.profile.limit === 0, after?.profile);
  check(
    'capital: a default closes Capital, not the Bharat ID',
    (await call('/identity/me', {token: cust.token})).data?.status === 'approved',
  );
  const seen = (await call(`/capital/shop/customers/${link}/quote`, {method: 'POST', token: shop.token, body: {}}))
    .data;
  check('capital: the shop sees the default', /did not repay/.test(seen?.warning ?? ''), seen);

  // Paying it: from the wallet, the shop paid less the fee, the fee invoiced.
  await call('/wallet/staff/adjust', {
    method: 'POST',
    token: boss,
    body: {key: crypto.randomUUID(), userId: cust.id, type: 'credit', amount: 2000, reason: 'Capital test'},
  });
  const shopBefore = (await call('/wallet', {token: shop.token})).data.balance;
  const custBeforePay = (await call('/wallet', {token: cust.token})).data.balance;
  check(
    'capital: paying after a default',
    (await call(`/capital/bills/${bill?._id}/pay`, {method: 'POST', token: cust.token})).data?.result === 'paid',
  );
  check(
    'capital: paid once',
    (await call(`/capital/bills/${bill?._id}/pay`, {method: 'POST', token: cust.token})).status === 409,
  );
  check(
    'capital: the customer paid the bill',
    (await call('/wallet', {token: cust.token})).data.balance === custBeforePay - 120000,
  );
  check(
    'capital: the shop got it less the fee',
    (await call('/wallet', {token: shop.token})).data.balance === shopBefore + 120000 - 1200,
  );
  const later = (await call('/capital/me', {token: cust.token})).data;
  check(
    'capital: the limit is given back and the default stays in history',
    later?.profile.used === 0 && later.profile.lastDefault?.repaidAt,
    later?.profile,
  );
  check(
    'capital: the fee is invoiced',
    Boolean(
      await until(async () =>
        (await call('/orders/invoices/mine', {token: shop.token})).data?.some?.(
          (i) => i.ref === `capital-fee-${bill._id}`,
        ),
      ),
    ),
  );

  // P2P: the customer (now stage 5 after the default, so nobody may lend to them) lends to the shop owner instead.
  const refused = await call('/capital/p2p/lookup', {
    method: 'POST',
    token: shop.token,
    body: {by: 'bharatId', value: cust.bharatId},
  });
  const rv = (
    await call('/capital/p2p/verify', {
      method: 'POST',
      token: shop.token,
      body: {checkId: refused.data?.checkId, code: refused.data?.devCode},
    })
  ).data;
  check('capital: after a default the profile says so', rv?.profile.stage === 5 && rv.profile.safeUpTo === 0, rv);
  const pl = (
    await call('/capital/p2p/lookup', {method: 'POST', token: cust.token, body: {by: 'bharatId', value: shop.bharatId}})
  ).data;
  const pv = (
    await call('/capital/p2p/verify', {
      method: 'POST',
      token: cust.token,
      body: {checkId: pl?.checkId, code: pl?.devCode},
    })
  ).data;
  const offerBody = {
    checkId: pv?.checkId,
    amountRupees: 500,
    dueOn: new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10),
  };
  check(
    'capital: no udhar to someone without an agreement',
    (await call('/capital/p2p', {method: 'POST', token: cust.token, body: offerBody})).error?.code === 'NO_AGREEMENT',
  );
  const shopReady = await getReady(shop);
  check('capital: the borrower got ready too', shopReady.signed?.signed === true, shopReady);
  const offer = (
    await call('/capital/p2p', {
      method: 'POST',
      token: cust.token,
      body: {
        checkId: pv?.checkId,
        amountRupees: 500,
        dueOn: new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10),
      },
    })
  ).data;
  check('capital: a P2P offer waits', offer?.status === 'offered', offer);
  const borrowerBefore = (await call('/wallet', {token: shop.token})).data.balance;
  check(
    'capital: accepted with the PIN',
    (
      await call(`/capital/p2p/${offer?._id}/decide`, {
        method: 'POST',
        token: shop.token,
        body: {decision: 'accept', pin: PIN, dob: DOB},
      })
    ).data?.status === 'active',
  );
  check(
    'capital: the money moved to the borrower',
    (await call('/wallet', {token: shop.token})).data.balance === borrowerBefore + 50000,
  );
  const p2pBill = (await call('/capital/me', {token: shop.token})).data?.bills.find((b) => b.kind === 'p2p' && b.mine);
  await capJobs(new Date(new Date(p2pBill?.dueAt ?? Date.now()).getTime() + 3_600_000));
  check(
    'capital: repaid on the date',
    (await call('/capital/me', {token: cust.token})).data?.loans.find((l) => l._id === offer?._id)?.status === 'paid',
  );
  check(
    'capital: every bill settled',
    (await call('/capital/me', {token: cust.token})).data?.bills.every((b) => b.status === 'paid'),
  );
}

// Pirento Black for professionals: checked by the team, a client's books kept apart, work charged to the day and
// billed the next day from the wallet; then a GST and an income tax return filed through the GSP and ERI stand-ins.
{
  const BLACK = process.env.BLACK_URL ?? 'http://127.0.0.1:4012';
  const blackJobs = (at) =>
    fetch(BLACK + '/internal/run-jobs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-internal-key': process.env.INTERNAL_KEY ?? 'dev-only-internal-key',
      },
      body: JSON.stringify({at: at.toISOString()}),
    }).then((r) => r.json());
  const caBody = {kind: 'ca', name: 'Asha Verma', regNo: '512345', pan: 'ABCPV1234K'};
  const noId = await login(`ca${Date.now()}@example.com`);
  check(
    'black: no Bharat ID, no professional account',
    (await call('/black/pro/apply', {method: 'POST', token: noId, body: caBody})).error?.code === 'NEEDS_BHARAT_ID',
  );
  const pro = caHolder.token;
  check(
    'black: no certificate, no application',
    (await call('/black/pro/apply', {method: 'POST', token: pro, body: caBody})).status === 400,
  );
  const certPdf = Buffer.from('%PDF-1.4 ICAI certificate of practice');
  const notPdf = {name: 'c.pdf', type: 'application/pdf', data: Buffer.from('MZ not a pdf').toString('base64')};
  check(
    'black: a certificate must really be a PDF or photo',
    (await call('/black/pro/apply', {method: 'POST', token: pro, body: {...caBody, certificate: notPdf}})).status ===
      400,
  );
  const cert = {name: 'icai.pdf', type: 'application/pdf', data: certPdf.toString('base64')};
  const applied = await call('/black/pro/apply', {method: 'POST', token: pro, body: {...caBody, certificate: cert}});
  check(
    'black: a CA asks to work for clients, with the certificate',
    applied.data?.status === 'requested' &&
      applied.data.certificate?.name === 'icai.pdf' &&
      !applied.data.certificate.file,
    applied,
  );
  const listed = (await call('/black/staff/pros?status=requested', {token: boss})).data?.find(
    (p) => p._id === applied.data?._id,
  );
  check(
    'black: the team sees the certificate, never its bytes in the list',
    listed?.certificate && !listed.certificate.file,
    listed,
  );
  const opened = await fetch(`${B}/black/staff/pros/${applied.data?._id}/certificate`, {
    headers: {authorization: `Bearer ${boss}`},
  });
  check(
    'black: the team opens the certificate',
    opened.ok && Buffer.from(await opened.arrayBuffer()).equals(certPdf),
    opened.status,
  );
  check(
    'black: the certificate is the team’s alone',
    (await fetch(`${B}/black/staff/pros/${applied.data?._id}/certificate`, {headers: {authorization: `Bearer ${pro}`}}))
      .status === 403,
  );
  const ok1 = await call(`/black/staff/pros/${applied.data?._id}`, {
    method: 'PATCH',
    token: boss,
    body: {status: 'approved'},
  });
  check('black: the team approves', ok1.data?.status === 'approved', ok1);
  await call('/black/staff/settings', {method: 'PUT', token: boss, body: {workPrices: {invoice: 1000, gstFile: 2000}}});
  const client = (
    await call('/black/pro/clients', {
      method: 'POST',
      token: pro,
      body: {name: 'Sharma Traders', type: 'proprietor', pan: 'ABCPS1234K', services: ['books', 'gst', 'itr']},
    })
  ).data;
  check('black: a client card with its services', client?.services?.length === 3, client);
  const itrDue = (await call('/black/pro/overview', {token: pro})).data?.[0]?.due.find((d) => d.kind === 'itr');
  check('black: the tracker shows the client’s income tax return', itrDue?.state === 'todo', itrDue);
  await call('/black/filings/outside', {
    method: 'POST',
    token: pro,
    headers: {'x-black-client': client?._id},
    body: {kind: 'itr', period: itrDue?.period, ack: '123456789012345'},
  });
  check(
    'black: a return filed elsewhere counts on the tracker',
    (await call('/black/pro/overview', {token: pro})).data?.[0]?.due.find((d) => d.kind === 'itr')?.state === 'filed',
  );
  check(
    'black: a company’s PAN is checked',
    (
      await call('/black/pro/clients', {
        method: 'POST',
        token: pro,
        body: {name: 'Sharma Pvt Ltd', type: 'company', pan: 'ABCPS1234K'},
      })
    ).status === 400,
  );
  const as = {'x-black-client': client?._id};
  await call('/black/books/business', {
    method: 'PUT',
    token: pro,
    headers: as,
    body: {name: 'Sharma Traders', gstin: '09ABCPS1234K1Z5', address: 'Kanpur', prefix: 'ST'},
  });
  const buyer = (
    await call('/black/books/clients', {
      method: 'POST',
      token: pro,
      headers: as,
      body: {name: 'Walk-in', state: 'Uttar Pradesh'},
    })
  ).data;
  const month = new Date(Date.now() - 32 * 86_400_000).toISOString().slice(0, 7);
  const inv = await call('/black/books/invoices', {
    method: 'POST',
    token: pro,
    headers: as,
    body: {clientId: buyer?._id, date: `${month}-05`, lines: [{desc: 'Goods', qty: 1, rate: 100000, gst: 18}]},
  });
  check('black: an invoice on the client’s books', inv.data?.number?.startsWith('ST/'), inv);
  check('black: own books untouched', (await call('/black/books/business', {token: pro})).data === null);
  check(
    'black: someone who is not an approved professional cannot use Black',
    (await call('/black/books/business', {token: user})).error?.code === 'NOT_PRO' &&
      (await call('/black/books/business', {token: user, headers: as})).error?.code === 'NOT_PRO',
  );
  const today = (await call('/black/pro/me', {token: pro})).data?.today;
  check('black: the work is charged to today', today?.amount === 1000 && today.count === 1, today);
  await blackJobs(new Date(Date.now() + 86_400_000));
  const [bill] = (await call('/black/pro/bills', {token: pro})).data ?? [];
  check('black: next day, an unpaid bill holds the CA', bill?.status === 'failed', bill);
  check(
    'black: held from more work',
    (
      await call('/black/books/invoices', {
        method: 'POST',
        token: pro,
        headers: as,
        body: {clientId: buyer?._id, date: `${month}-06`, lines: [{desc: 'More', qty: 1, rate: 100, gst: 18}]},
      })
    ).error?.code === 'PRO_HELD',
  );
  await call('/wallet/topup', {method: 'POST', token: pro, body: {amount: 100}});
  const paid = await call(`/black/pro/bills/${bill?._id}/pay`, {method: 'POST', token: pro});
  check('black: paid from the wallet', paid.data?.status === 'paid' && paid.data.via === 'wallet', paid);
  check('black: the hold is lifted', (await call('/black/pro/me', {token: pro})).data?.pro?.held === false);

  const filings = (await call('/black/filings', {token: pro, headers: as})).data;
  if (filings?.gsp && filings?.eri) {
    let g = (
      await call('/black/filings/gst', {
        method: 'POST',
        token: pro,
        headers: as,
        body: {gstin: '09ABCPS1234K1Z5', username: 'sharma', pan: 'ABCPS1234K', month, form: 'gstr1'},
      })
    ).data;
    g = (await call(`/black/filings/${g?._id}/otp`, {method: 'POST', token: pro, headers: as, body: {otp: '123456'}}))
      .data;
    check('black: GST session opened with the OTP', g?.status === 'ready', g);
    g = (await call(`/black/filings/${g?._id}/submit`, {method: 'POST', token: pro, headers: as, body: {}})).data;
    check('black: GSTR-1 saved and submitted', g?.status === 'submitted', g);
    g = (await call(`/black/filings/${g?._id}/otp`, {method: 'POST', token: pro, headers: as, body: {otp: '123456'}}))
      .data;
    check('black: filed with the EVC, ARN back', g?.status === 'filed' && Boolean(g.ack), g);
    const fy = (() => {
      const d = new Date(Date.now() - 400 * 86_400_000);
      const y = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
      return `${String(y).slice(2)}-${String(y + 1).slice(2)}`;
    })();
    const person = (
      await call('/black/pro/clients', {
        method: 'POST',
        token: pro,
        body: {name: 'Ravi Kumar', type: 'individual', pan: 'ABCPK1234L', services: ['itr']},
      })
    ).data;
    const forRavi = {token: pro, headers: {'x-black-client': person?._id}};
    let t = (
      await call('/black/filings/itr', {method: 'POST', ...forRavi, body: {pan: 'ABCPK1234L', dob: '1990-01-01', fy}})
    ).data;
    t = (await call(`/black/filings/${t?._id}/otp`, {method: 'POST', ...forRavi, body: {otp: '123456'}})).data;
    check('black: the department’s prefill comes back', t?.prefill?.salary === 90000000, t);
    t = (
      await call(`/black/filings/${t?._id}/submit`, {
        method: 'POST',
        ...forRavi,
        body: {input: t?.prefill, regime: 'new'},
      })
    ).data;
    check('black: income tax return submitted as ITR-1', t?.status === 'submitted' && t.summary?.form === 'ITR-1', t);
    t = (await call(`/black/filings/${t?._id}/otp`, {method: 'POST', ...forRavi, body: {otp: '123456'}})).data;
    check('black: e-verified with an acknowledgement', t?.status === 'filed' && Boolean(t.ack), t);
  }
}

// ── Account centre: a refunded wallet sale's credit note, the year of invoices, sessions, data download, push ──
{
  const W = process.env.WALLET_URL ?? 'http://127.0.0.1:4002';
  const move = (type, body) =>
    fetch(`${W}/internal/${type}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-internal-key': process.env.INTERNAL_KEY ?? 'dev-only-internal-key',
      },
      body: JSON.stringify(body),
    });
  const acct = await login(`acct${Date.now()}@example.com`);
  const me = (await call('/auth/me', {token: acct})).data;
  await call('/wallet/topup', {method: 'POST', token: acct, body: {amount: 500}});
  const ref = `black-doc-e2e${Date.now()}`;
  await move('debit', {userId: me?._id, amount: 10000, ref, note: 'E2E document'});
  const saleOf = async () => (await call('/orders/invoices/mine/year', {token: acct})).data?.find((i) => i.ref === ref);
  let sale;
  for (let i = 0; i < 20 && !sale; i++) sale = (await saleOf()) ?? (await new Promise((r) => setTimeout(r, 250)));
  check('a wallet sale is invoiced in the year', sale?.status === 'issued' && sale.amounts?.total === 10000, sale);
  await move('credit', {userId: me?._id, amount: 10000, ref: `refund-${ref}`, note: 'E2E refund'});
  for (let i = 0; i < 20 && sale?.status !== 'cancelled'; i++) {
    await new Promise((r) => setTimeout(r, 250));
    sale = await saleOf();
  }
  check(
    'a refunded wallet sale gets its credit note',
    sale?.status === 'cancelled' && Boolean(sale.creditNote?.no),
    sale,
  );
  const csv = await fetch(B + '/orders/invoices/mine/year.csv', {headers: {authorization: `Bearer ${acct}`}});
  check('the year downloads as CSV', csv.status === 200 && (await csv.text()).includes(sale?.invoiceNo ?? '—'));

  const sessions = (await call('/auth/me/sessions', {token: acct})).data;
  check('sessions list the sign-in with its browser', sessions?.length >= 1 && Boolean(sessions[0].device), sessions);
  check(
    'a stranger cannot end a session',
    (await call(`/auth/me/sessions/${sessions?.[0]?.id}`, {method: 'DELETE', token: user})).status === 404,
  );
  check('sign-in history', (await call('/auth/me/sign-ins', {token: acct})).data?.length >= 1);
  check(
    'a session ends',
    (await call(`/auth/me/sessions/${sessions?.[0]?.id}`, {method: 'DELETE', token: acct})).data?.ended === true,
  );

  const dump = await fetch(B + '/auth/me/export', {headers: {authorization: `Bearer ${acct}`}});
  const text = await dump.text();
  const all = JSON.parse(text || '{}');
  check('the data download holds the account', dump.status === 200 && all.account?.email === me?.email, all.account);
  check(
    'the data download holds the wallet',
    all.wallet?.transactions?.some((t) => t.ref === ref),
    all.wallet,
  );
  check(
    'the data download holds the invoices',
    all.orders?.invoices?.some((i) => i.ref === ref),
  );
  check('the data download carries no secrets', !/"(passwordHash|iv|tag|blobKey|pinHash)"/.test(text));
  check('the vault stays out of the download', typeof all.vault === 'string');

  check('push is off without VAPID keys', (await call('/auth/push/key')).data?.key === null);
  check(
    'a push address must be a browser push service',
    (await call('/auth/me/push', {method: 'POST', token: acct, body: {endpoint: 'https://169.254.169.254/x'}}))
      .status === 400,
  );
  check('capital: what waits on a person', (await call('/capital/me/waiting', {token: acct})).data?.approvals === 0);
  check('black: what waits on a person', (await call('/black/pro/waiting', {token: acct})).status === 200);
}

// ── The other staff roles: each sees its own desk, the auditor only reads ──
{
  const boss2 = (await staffIn({staffId: 'root.admin', password: 'change-me-now-123'})).data.token;
  const tag = Date.now().toString().slice(-6);
  const as = {};
  for (const role of ['lead', 'kyc', 'warehouse', 'collections', 'expert', 'editor', 'mentor', 'auditor']) {
    const staffId = `${role}${tag}`;
    const made = await call('/auth/admin/staff', {
      method: 'POST',
      token: boss2,
      body: {staffId, email: `${staffId}@example.com`, role, password: 'first-pass-123'},
    });
    const signed = (await staffIn({staffId, password: 'first-pass-123'})).data;
    as[role] = {token: signed?.token, id: made.data?._id};
  }
  check(
    'every new staff role signs in',
    Object.values(as).every((r) => r.token && r.id),
    as,
  );
  const code = async (role, path, opts = {}) => (await call(path, {...opts, token: as[role].token})).status;

  check(
    'the auditor reads invoices and the audit trail',
    (await code('auditor', '/orders/staff/invoices')) === 200 && (await code('auditor', '/auth/admin/audit')) === 200,
  );
  // Daily work: the sidebar's numbers, the palette's Bharat ID lookup, older ledger pages.
  const counts = await Promise.all(
    ['/orders/staff/queue', '/support/staff/queue', '/support/staff/enquiries', '/identity/staff/queue'].map(
      async (path) => (await call(`${path}?count=1`, {token: boss2})).data?.count,
    ),
  );
  check(
    'each queue answers with just its count',
    counts.every((n) => Number.isInteger(n)),
    counts,
  );
  check(
    'a Bharat ID that is not one finds nothing',
    (await call('/identity/staff/find?bharatId=nope', {token: boss2})).data === null,
  );
  const page1 = (await call('/wallet/staff/transactions', {token: boss2})).data?.transactions ?? [];
  const page2 = (await call(`/wallet/staff/transactions?before=${page1.at(-1)?._id}`, {token: boss2})).data
    ?.transactions;
  check(
    'the ledger pages back from a row',
    Array.isArray(page2) && page2.every((t) => Number(t._id) < Number(page1.at(-1)._id)),
  );
  // Numbers: the funnel and team work for leads; money only for finance, superadmins and auditors.
  const nums = (await call('/orders/staff/numbers?days=365', {token: boss2})).data;
  check('the order funnel', nums?.funnel.placed >= nums?.funnel.paid && nums.funnel.paid > 0, nums?.funnel);
  check(
    'revenue comes from invoices',
    nums?.revenue?.byProduct.some((r) => r.total > 0),
    nums?.revenue,
  );
  const leadNums = (await call('/orders/staff/numbers', {token: as.lead.token})).data;
  check(
    'a team lead sees the work, not the money',
    leadNums && leadNums.revenue === null && Array.isArray(leadNums.team),
  );
  check('the auditor reads the numbers', (await code('auditor', '/support/staff/numbers')) === 200);
  check('other staff do not', (await code('kyc', '/orders/staff/numbers')) === 403);
  const tix = (await call('/support/staff/numbers?days=365', {token: boss2})).data;
  check('ticket ratings count', tix?.team.some((r) => r.rated > 0) && tix.low.some((r) => r.comment === 'Slow'), tix);
  // Per product: Capital's days past due, Bharat ID's shared details, Black dues, Green's large trades, mentors.
  const buckets = (await call('/capital/staff/collections/buckets', {token: boss2})).data;
  check(
    'bills past due, in four buckets',
    buckets?.length === 4 && buckets.every((b) => Number.isInteger(b.bills)),
    buckets,
  );
  check(
    'shared details across applications',
    Array.isArray((await call('/identity/staff/signals', {token: boss2})).data),
  );
  const pros = (await call('/black/staff/pros', {token: boss2})).data;
  check(
    'what each professional owes',
    pros?.every((p) => Number.isInteger(p.owed)),
    pros?.[0],
  );
  check('large trades are listed', Array.isArray((await call('/green/staff/market', {token: boss2})).data?.big));
  const mentors = (await call('/learning/staff/intern/mentors', {token: boss2})).data;
  check('each mentor’s load', Array.isArray(mentors?.mentors) && Number.isInteger(mentors.unmentored), mentors);
  const chain = await call('/auth/admin/audit/check', {token: as.auditor.token});
  check('the audit chain holds', chain.data?.brokenAt === null && chain.data?.checked > 0, chain);
  const staffMade = await call('/auth/admin/audit?action=staff.', {token: as.auditor.token});
  check(
    'the audit trail filters by action',
    staffMade.data?.items?.length > 0 && staffMade.data.items.every((r) => r.action.startsWith('staff.')),
    staffMade.data?.items?.slice(0, 3),
  );
  const csvRes = await fetch(`${B}/auth/admin/audit.csv?action=staff.`, {
    headers: {authorization: `Bearer ${as.auditor.token}`},
  });
  check('the audit trail downloads as CSV', csvRes.ok && (await csvRes.text()).startsWith('No,When,Who'));
  const wrote = await call('/orders/staff/invoices/settings', {method: 'PUT', token: as.auditor.token, body: {}});
  check('the auditor changes nothing', wrote.status === 403 && wrote.error?.code === 'READ_ONLY', wrote);
  check(
    'the auditor sees no orders or accounts',
    (await code('auditor', '/orders/staff/queue')) === 403 && (await code('auditor', '/auth/admin/users')) === 403,
  );

  check(
    'a Bharat ID reviewer reviews IDs, not orders',
    (await code('kyc', '/identity/staff/queue')) === 200 && (await code('kyc', '/orders/staff/queue')) === 403,
  );
  check(
    'the warehouse sees parcels, not invoices',
    (await code('warehouse', '/orders/staff/shipments')) === 200 &&
      (await code('warehouse', '/orders/staff/invoices')) === 403,
  );
  check(
    'collections work the bills only',
    (await code('collections', '/capital/staff/collections')) === 200 &&
      (await code('collections', '/capital/staff/merchants')) === 403,
  );
  check(
    'a content editor edits a page, not packages',
    (await code('editor', '/catalog/staff/services/gst-registration/page')) === 200 &&
      (await code('editor', '/catalog/staff/services/gst-registration/packages', {
        method: 'PUT',
        body: {packages: []},
      })) === 403,
  );
  check(
    'a mentor sees interns, not paid work',
    (await code('mentor', '/learning/staff/program/enrolments')) === 200 &&
      (await code('mentor', '/learning/staff/program/work')) === 403,
  );

  // A team lead sees every order and hands one to a legal expert, who then sees only that one.
  const all = (await call('/orders/staff/queue?status=paid', {token: as.lead.token})).data ?? [];
  const open = all.find((o) => !o.assignee?.id) ?? all[0];
  check('a team lead sees the order queue', Array.isArray(all) && Boolean(open), all.length);
  check('an expert cannot open work not handed to them', (await code('expert', `/orders/${open?._id}`)) === 404);
  const handed = await call(`/orders/staff/${open?._id}/assign`, {
    method: 'PATCH',
    token: as.lead.token,
    body: {assignee: {id: as.expert.id, email: `expert${tag}@example.com`}},
  });
  check('a team lead hands an order to someone', handed.data?.assignee?.id === as.expert.id, handed);
  const mine = (await call('/orders/staff/queue?status=paid', {token: as.expert.token})).data ?? [];
  check(
    'an expert sees only what is handed to them',
    mine.length >= 1 && mine.every((o) => o.assignee?.id === as.expert.id),
    mine.length,
  );
  check('an expert opens the order handed to them', (await code('expert', `/orders/${open?._id}`)) === 200);
  await call(`/orders/staff/${open?._id}/assign`, {method: 'PATCH', token: boss2, body: {assignee: null}});
  check(
    'a team lead reads tickets but not payments',
    (await code('lead', '/support/staff/queue')) === 200 && (await code('lead', '/orders/staff/invoices')) === 403,
  );
}

// ── Ecosystem: status, launch checklist, Vault papers, Pirento Pass, referral, family, WhatsApp badge ──
{
  const status = await call('/status');
  check(
    'the status page lists each service',
    Array.isArray(status.data?.services) && status.data.services.length > 3,
    status,
  );
  check('the launch checklist is staff only', (await call('/launch', {token: user})).status === 403);
  const launch = await call('/launch', {token: boss});
  check(
    'the launch checklist says set or not, never a value',
    launch.data?.env && !JSON.stringify(launch.data).includes('change-me-now'),
    launch,
  );
  const papers = await call('/vault/papers', {token: user});
  check('Vault lists papers from across Pirento', Array.isArray(papers.data?.papers), papers);

  // Pirento Pass: a superadmin makes one from an AI plan; a customer buys it from the wallet, once a day.
  const aiPlan = (
    await call('/ai/staff/ai/plans', {
      method: 'POST',
      token: boss,
      body: {name: `Pass AI ${Date.now() % 1e5}`, price: 9900, dailyLimit: 50, months: 1},
    })
  ).data;
  const pass = await call('/orders/staff/passes', {
    method: 'POST',
    token: boss,
    body: {name: 'E2E pass', price: 14900, months: 2, aiPlanId: aiPlan?._id ?? '', vaultPlanId: ''},
  });
  check(
    'a superadmin makes a pass from an AI plan',
    Boolean(aiPlan?.name) && pass.data?.ai?.name === aiPlan.name,
    pass,
  );
  check(
    'a pass needs a real plan',
    (
      await call('/orders/staff/passes', {
        method: 'POST',
        token: boss,
        body: {name: 'Bad', price: 100, months: 1, aiPlanId: '000000000000000000000000'},
      })
    ).status === 400,
  );
  const passer = await login(`pass${Date.now()}@example.com`);
  await call('/wallet/topup', {method: 'POST', token: passer, body: {amount: 149}});
  const bought = await Promise.all(
    [1, 2].map(() => call(`/orders/pass/${pass.data?._id}/buy`, {method: 'POST', token: passer})),
  );
  check(
    'buying a pass gives its AI plan',
    bought.some((b) => b.data?.ai?.given === true),
    bought,
  );
  check('two quick buys charge once', (await call('/wallet', {token: passer})).data?.balance === 0);
  const usage = await call('/ai/usage', {token: passer});
  check('the AI plan from the pass is running', Boolean(usage.data?.plan), usage);
  await call(`/orders/staff/passes/${pass.data?._id}`, {
    method: 'PUT',
    token: boss,
    body: {name: 'E2E pass', price: 14900, months: 2, aiPlanId: aiPlan?._id, vaultPlanId: '', active: false},
  });
  check('a retired pass is not on offer', !(await call('/orders/passes')).data?.some((p) => p._id === pass.data?._id));

  // Referral: a friend's first order takes the invite code; the inviter gets a code once that order is done.
  const inviter = await login(`inv${Date.now()}@example.com`);
  const friend = await login(`friend${Date.now()}@example.com`);
  const ref = (await call('/orders/referral/me', {token: inviter})).data;
  check('each customer has an invite code', /^INV[A-Z0-9]{6}$/.test(ref?.code ?? ''), ref);
  const own = await call('/orders', {
    method: 'POST',
    token: inviter,
    body: {serviceSlug: 'gst-registration', intake, coupon: ref.code},
  });
  check('an invite code does not work for its owner', own.status === 400, own);
  const fo = (
    await call('/orders', {
      method: 'POST',
      token: friend,
      body: {serviceSlug: 'gst-registration', intake, coupon: ref.code},
    })
  ).data;
  check('a friend gets the invite discount', fo?.discount > 0, fo);
  await call('/wallet/topup', {method: 'POST', token: friend, body: {amount: fo.amount / 100}});
  await call(`/orders/${fo._id}/pay/wallet`, {method: 'POST', token: friend});
  await call(`/orders/staff/${fo._id}`, {method: 'PATCH', token: boss, body: {status: 'in_progress', note: ''}});
  await call(`/orders/staff/${fo._id}`, {method: 'PATCH', token: boss, body: {status: 'completed', note: 'Done'}});
  let earned;
  for (let i = 0; i < 20 && !earned?.length; i++) {
    earned = (await call('/orders/referral/me', {token: inviter})).data?.rewards;
    if (!earned?.length) await new Promise((r) => setTimeout(r, 150));
  }
  check('the inviter earns a one-time code', earned?.length === 1 && /^THX/.test(earned[0].code), earned);
  const again = await call('/orders', {
    method: 'POST',
    token: friend,
    body: {serviceSlug: 'gst-registration', intake, coupon: ref.code},
  });
  check('an invite code works on a first order only', again.status === 400, again);
  const theirs = await call('/orders', {
    method: 'POST',
    token: friend,
    body: {serviceSlug: 'gst-registration', intake, coupon: earned?.[0]?.code},
  });
  check('an earned code works only for its owner', theirs.status === 400, theirs);

  // Family: invite by mobile, accept, send money once per key.
  const famOwner = await login(`fam${Date.now()}@example.com`);
  // The member signs up with a mobile, as anyone does.
  const mobile = `8${String(Date.now()).slice(-9)}`;
  const kin = {name: 'Kin Verma', email: `kin${Date.now()}@example.com`, phone: mobile};
  const codes = (await call('/auth/register/start', {method: 'POST', body: kin})).data?.devCodes;
  const {ticket: kinTicket} =
    (
      await call('/auth/register/verify', {
        method: 'POST',
        body: {...kin, emailCode: codes?.email, phoneCode: codes?.phone},
      })
    ).data ?? {};
  const famMember = (
    await call('/auth/register', {
      method: 'POST',
      body: {
        ticket: kinTicket,
        username: `kin${String(Date.now()).slice(-8)}`,
        password: 'goodpass123',
        acceptTerms: true,
      },
    })
  ).data?.token;
  const inv = await call('/auth/me/family', {
    method: 'POST',
    token: famOwner,
    body: {phone: mobile, relation: 'Sister'},
  });
  check('family: invite by mobile', inv.status === 201, inv);
  const theirList = (await call('/auth/me/family', {token: famMember})).data?.links ?? [];
  const link = theirList.find((l) => l.role === 'member');
  check('family: the member sees the invitation', link?.status === 'invited', theirList);
  const early = await call(`/auth/me/family/${link?._id}/send`, {
    method: 'POST',
    token: famOwner,
    body: {amount: 10, key: crypto.randomUUID()},
  });
  check('family: no money before they accept', early.status === 404, early);
  await call(`/auth/me/family/${link?._id}/accept`, {method: 'POST', token: famMember});
  const ownerView = (await call('/auth/me/family', {token: famOwner})).data?.links?.[0];
  check(
    'family: the owner sees the Bharat ID status once joined',
    ownerView?.status === 'joined' && 'bharatId' in ownerView,
    ownerView,
  );
  await call('/wallet/topup', {method: 'POST', token: famOwner, body: {amount: 50}});
  const key = crypto.randomUUID();
  await Promise.all(
    [1, 2].map(() =>
      call(`/auth/me/family/${link?._id}/send`, {method: 'POST', token: famOwner, body: {amount: 20, key}}),
    ),
  );
  check('family: money moves once per key', (await call('/wallet', {token: famMember})).data?.balance === 2000);

  // Start a business reads orders; the One badge is an SVG.
  const badge = await fetch(`${B}/orders/one/badge/PO-000000`);
  check(
    'a badge for an unknown member says not valid',
    badge.headers.get('content-type')?.includes('svg') && (await badge.text()).includes('Not valid'),
  );
}

// ── Admin operations: rollouts, view as customer, webhook inbox, first answers, grievances, segments, disputes,
// reconciliation ──
{
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Rollouts: a superadmin narrows a feature; the public settings carry it; customers cannot change it.
  const narrowed = await call('/catalog/staff/rollouts', {
    method: 'PUT',
    token: boss,
    body: {rollouts: [{id: 'hindi', mode: 'staff', percent: 0}]},
  });
  check('rollout: a superadmin narrows a feature', narrowed.data?.rollouts?.[0]?.mode === 'staff', narrowed);
  check(
    'rollout: the public settings carry it',
    (await call('/catalog/settings')).data?.rollouts?.some((r) => r.id === 'hindi' && r.mode === 'staff'),
  );
  check(
    'rollout: a customer cannot change it',
    (await call('/catalog/staff/rollouts', {method: 'PUT', token: user, body: {rollouts: []}})).status === 403,
  );
  await call('/catalog/staff/rollouts', {method: 'PUT', token: boss, body: {rollouts: []}});

  // View as customer: a 15-minute read-only token, audited; nothing can be changed with it.
  const me = (await call('/auth/me', {token: user})).data;
  const bossMe = (await call('/auth/me', {token: boss})).data;
  const view = await call(`/auth/admin/users/${me._id}/view`, {
    method: 'POST',
    token: boss,
    body: {reason: 'Checking what they see'},
  });
  check('view as: a token for the customer', typeof view.data?.token === 'string', view);
  check('view as: it reads their account', (await call('/auth/me', {token: view.data?.token})).data?._id === me._id);
  const blocked = await call('/wallet/topup', {method: 'POST', token: view.data?.token, body: {amount: 10}});
  check('view as: nothing can be changed', blocked.error?.code === 'VIEW_ONLY', blocked);
  check(
    'view as: never a staff account',
    (
      await call(`/auth/admin/users/${bossMe._id}/view`, {
        method: 'POST',
        token: boss,
        body: {reason: 'Checking what they see'},
      })
    ).error?.code === 'NOT_CUSTOMER',
  );
  check(
    'view as: customers cannot',
    (await call(`/auth/admin/users/${me._id}/view`, {method: 'POST', token: user, body: {reason: 'just looking'}}))
      .status === 403,
  );
  const audited = await call('/auth/admin/audit?action=user.view-as', {token: boss});
  check(
    'view as: audited with the reason',
    JSON.stringify(audited.data ?? '').includes('Checking what they see'),
    audited,
  );

  // Webhook inbox: a provider call the service refused is kept, and sent again through the same check.
  await fetch(`${B}/orders/payments/razorpay/webhook`, {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-razorpay-signature': 'bad'},
    body: JSON.stringify({event: 'payment.captured', e2e: true}),
  });
  let kept;
  for (let i = 0; i < 20 && !kept; i++) {
    await wait(150);
    kept = (await call('/auth/admin/webhooks?service=orders&failed=1', {token: boss})).data?.find(
      (w) => w.path === '/payments/razorpay/webhook' && w.body.includes('"e2e":true') && !w.replay,
    );
  }
  check('webhook inbox: the refused call is kept', kept?.status === 400 && kept.event === 'payment.captured', kept);
  check(
    'webhook inbox: only the signing headers',
    kept?.headers?.['x-razorpay-signature'] === 'bad' && !('authorization' in (kept?.headers ?? {})),
    kept,
  );
  const replay = await call(`/system/webhooks/${kept?._id}/replay`, {method: 'POST', token: boss});
  check('webhook inbox: sent again, same answer', replay.data?.status === 400, replay);
  check('webhook inbox: customers cannot read it', (await call('/auth/admin/webhooks', {token: user})).status === 403);

  // First answer: a staff reply is kept once; Numbers counts it.
  const tk = (
    await call('/support', {
      method: 'POST',
      token: user,
      body: {subject: 'First answer check', message: 'Is anyone there?', priority: 'high'},
    })
  ).data;
  check(
    'first answer: a new ticket is not late yet',
    !(await call('/support/staff/queue?late=1', {token: boss})).data?.some((x) => x._id === tk?._id),
  );
  await call(`/support/${tk?._id}/messages`, {method: 'POST', token: boss, body: {body: 'Yes, looking now.'}});
  const answered = (await call(`/support/${tk?._id}`, {token: boss})).data;
  check('first answer: kept on the ticket', Boolean(answered?.firstReplyAt), answered);
  await call(`/support/${tk?._id}/messages`, {method: 'POST', token: boss, body: {body: 'And again.'}});
  check(
    'first answer: kept once',
    (await call(`/support/${tk?._id}`, {token: boss})).data?.firstReplyAt === answered?.firstReplyAt,
  );
  const sn = (await call('/support/staff/numbers?days=7', {token: boss})).data?.firstReply;
  check('first answer: Numbers counts it', sn?.met >= 1 && sn.targets?.high === 4, sn);

  // Grievances: anyone writes; the team acknowledges then decides, each move once.
  const gBody = {
    name: 'Asha Verma',
    email: `griev${Date.now()}@example.com`,
    topic: 'order',
    text: 'My refund for the order never reached my bank account.',
  };
  const g = await call('/support/grievances', {method: 'POST', body: gBody});
  check('grievance: received with a number', g.status === 201 && g.data?.grievanceNo > 700_000, g);
  check(
    'grievance: deadlines of 24 hours and 15 days',
    new Date(g.data?.ackDueAt) - Date.now() > 23 * 3_600_000 && new Date(g.data?.dueAt) - Date.now() > 14 * 86_400_000,
  );
  check(
    'grievance: too short is refused',
    (await call('/support/grievances', {method: 'POST', body: {...gBody, text: 'bad'}})).status === 400,
  );
  const gBot = await call('/support/grievances', {method: 'POST', body: {...gBody, website: 'x.example'}});
  check('grievance: a bot learns nothing', gBot.status === 201 && !gBot.data?.grievanceNo);
  check(
    'grievance: customers cannot read the desk',
    (await call('/support/staff/grievances', {token: user})).status === 403,
  );
  const gRow = (await call(`/support/staff/grievances?q=${g.data?.grievanceNo}`, {token: boss})).data?.[0];
  check('grievance: on the desk', gRow?.status === 'received', gRow);
  const ack = await call(`/support/staff/grievances/${gRow?._id}/acknowledge`, {method: 'POST', token: boss, body: {}});
  check('grievance: acknowledged', ack.data?.status === 'acknowledged' && ack.data.acknowledgedAt, ack);
  check(
    'grievance: acknowledged once',
    (await call(`/support/staff/grievances/${gRow?._id}/acknowledge`, {method: 'POST', token: boss, body: {}}))
      .status === 409,
  );
  check(
    'grievance: a decision needs words',
    (await call(`/support/staff/grievances/${gRow?._id}/resolve`, {method: 'POST', token: boss, body: {answer: 'ok'}}))
      .status === 400,
  );
  const done = await call(`/support/staff/grievances/${gRow?._id}/resolve`, {
    method: 'POST',
    token: boss,
    body: {answer: 'The refund was sent again today; it reaches your bank in 5 to 7 days.'},
  });
  check('grievance: resolved with the answer', done.data?.status === 'resolved' && done.data.answer, done);
  const officer = await call('/catalog/staff/officer', {
    method: 'PUT',
    token: boss,
    body: {name: 'Test Officer', title: 'Grievance officer', email: 'grievance@example.com'},
  });
  check(
    'grievance: the officer shows on the public settings',
    officer.status === 200 && (await call('/catalog/settings')).data?.officer?.name === 'Test Officer',
    officer,
  );

  // Segmented announcements: the team sees how many a segment reaches before sending.
  const all = (
    await call('/auth/staff/notices/broadcasts/count', {method: 'POST', token: boss, body: {audience: 'customers'}})
  ).data?.count;
  const legalBuyers = await call('/auth/staff/notices/broadcasts/count', {
    method: 'POST',
    token: boss,
    body: {audience: 'customers', segment: {product: 'legal'}},
  });
  const withId = (
    await call('/auth/staff/notices/broadcasts/count', {
      method: 'POST',
      token: boss,
      body: {audience: 'customers', segment: {bharatId: 'issued'}},
    })
  ).data?.count;
  const withoutId = (
    await call('/auth/staff/notices/broadcasts/count', {
      method: 'POST',
      token: boss,
      body: {audience: 'customers', segment: {bharatId: 'none'}},
    })
  ).data?.count;
  check(
    'segments: buyers of a product are some of the customers',
    legalBuyers.data?.count >= 1 && legalBuyers.data.count <= all,
    legalBuyers,
  );
  check('segments: with and without a Bharat ID add up', withId + withoutId === all, {all, withId, withoutId});
  check(
    'segments: customers cannot count',
    (await call('/auth/staff/notices/broadcasts/count', {method: 'POST', token: user, body: {audience: 'customers'}}))
      .status === 403,
  );

  // Disputes and reconciliation: finance only; without Razorpay keys there is nothing to reconcile.
  check('disputes: finance reads the list', Array.isArray((await call('/orders/staff/disputes', {token: boss})).data));
  check('disputes: customers cannot', (await call('/orders/staff/disputes', {token: user})).status === 403);
  const recon = await call('/orders/staff/recon', {token: boss});
  check('reconcile: lists the days', Array.isArray(recon.data?.runs), recon);
  if (!recon.data?.on)
    check(
      'reconcile: refused while card payments are off',
      (await call('/orders/staff/recon/run', {method: 'POST', token: boss, body: {day: '2026-01-01'}})).error?.code ===
        'RAZORPAY_OFF',
    );
}

console.log(`${ok} passed, ${bad} failed`);
process.exitCode = bad ? 1 : 0;
