// Provider contract checks: one call through each adapter Pirento uses (Digio sign, KYC and eNACH, Blue Dart, the
// insurer, the ERI and GSP, API Setu, WhatsApp) to see that the provider answers in the shape the adapter reads.
// Run with the same variables as the services, against the stand-in (`node scripts/providers-standin.mjs`, the CI
// variables) or a provider's sandbox before launch: `node scripts/providers-check.mjs`. Some calls start real requests
// (a sign request, a KYC, a mandate, an OTP, a WhatsApp message), so never with production keys. A provider that is
// not switched on is skipped. Exits 1 when any answer does not fit.
import {linesPdf} from '@pirento/shared/server';

if (process.env.NODE_ENV === 'production') {
  console.error('Not with production keys: these checks start real requests.');
  process.exit(1);
}
const MOBILE = process.env.CHECK_MOBILE ?? '9876500000'; // the sandbox's test mobile
let bad = 0;

async function check(name, run, fits) {
  try {
    const out = await run();
    const ok = fits(out);
    console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(out));
    if (!ok) bad++;
  } catch (err) {
    if (/_OFF$/.test(err.code ?? '')) return console.log('skip', name, '(not switched on)');
    console.log('FAIL', name, err.code ?? '', err.message);
    bad++;
  }
}
const str = (v) => typeof v === 'string' && v.length > 0;
const pdf = await linesPdf(['Pirento provider check', 'A test document; nothing to sign for real.']);

const legal = await import('../services/orders/src/lib/digio.js');
await check(
  'Digio: sign request and its status',
  async () => {
    const r = await legal.signRequest({
      fileName: 'provider-check.pdf',
      pdf,
      signers: [{mobile: MOBILE, name: 'Test Person'}],
      reason: 'Provider check',
      callback: `check-${Date.now()}`,
    });
    return {...r, status: await legal.documentStatus(r.id)};
  },
  (r) => str(r.id) && str(r.status),
);

const id = await import('../services/identity/src/lib/digio.js');
await check(
  'Digio: KYC request and its result',
  async () => {
    const identity = {_id: `check${Date.now()}`, sections: {contact: {mobile: MOBILE}}};
    const r = await id.createKyc({identity, name: 'Test Person', attempt: 1});
    return {...r, result: await id.kycResult(r.id)};
  },
  (r) => str(r.id) && str(r.token) && str(r.result.status) && Array.isArray(r.result.actions),
);

const capital = await import('../services/capital/src/lib/digio.js');
await check(
  'Digio: eNACH mandate and its status',
  async () => {
    const r = await capital.createMandate({
      userId: 'check',
      identifier: MOBILE,
      name: 'Test Person',
      maxAmount: 100000,
    });
    return {...r, state: await capital.mandateStatus(r.id)};
  },
  (r) => str(r.id) && ['requested', 'active', 'failed'].includes(r.state.status),
);

const bluedart = await import('../services/orders/src/lib/bluedart.js');
await check(
  'Blue Dart: sign in and track',
  () => bluedart.trackWaybill(process.env.CHECK_WAYBILL ?? '00000000000'),
  (r) => r === null || (str(r.status) && Array.isArray(r.scans)),
);

const insurer = await import('../services/capital/src/lib/insurer.js');
await check(
  'Insurer: a quote, read back',
  async () => {
    const q = await insurer.quote({cover: 500000, holder: {name: 'Test Person', mobile: MOBILE, bharatId: 'check'}});
    return {q, again: await insurer.getQuote(q.quoteId)};
  },
  ({q, again}) => str(q.quoteId) && Number.isInteger(q.premium) && again.premium === q.premium,
);

const filers = await import('../services/black/src/lib/filers.js');
await check(
  'ERI: client OTP',
  () => filers.itd.addClient({pan: process.env.CHECK_PAN ?? 'ABCPE1234F', dob: '1990-01-01'}),
  (r) => str(r.txnId),
);
await check(
  'GSP: GSTN OTP',
  () => filers.gstn.otp({gstin: process.env.CHECK_GSTIN ?? '09ABCPE1234F1Z5', username: 'check'}),
  (r) => str(r.txnId),
);

const apisetu = await import('../services/vault/src/lib/apisetu.js');
await check(
  'API Setu: death certificate lookup',
  () => apisetu.fetchDeathCertificate('chennaicorp', {REGNO: '2013/04/045/001204/0', DATEOFDEATH: '01/01/2020'}),
  (r) => r === null || Buffer.isBuffer(r.pdf),
);

const {sendWhatsApp} = await import('@pirento/shared/server');
await check(
  'WhatsApp: the update template',
  () => sendWhatsApp(MOBILE, {template: 'pirento_update', params: ['Check', 'Provider check', 'ok', 'pirento.in']}),
  (r) => str(r),
);

console.log(bad ? `${bad} did not fit` : 'every switched-on provider fits');
process.exit(bad ? 1 : 0);
