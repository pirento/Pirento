// The Digio calls Pirento Capital needs: Aadhaar eSign (with an e-stamp) of a bill or loan document, and the eNACH
// mandate that takes a due bill from the person's bank when their wallet is short.
// shortcut: the eNACH paths and fields follow Digio's NACH API as documented to us and the local stand-in; check
// them against Digio's current docs and Pirento's corporate config before switching mandates on in production.
import {ApiError, alertTeam} from '@pirento/shared/server';
import {config, digioOn, mandateOn} from '../config.js';

const auth = () => `Basic ${Buffer.from(`${config.digio.clientId}:${config.digio.clientSecret}`).toString('base64')}`;
const lower = (s) => String(s ?? '').toLowerCase();

async function call(method, path, body) {
  if (!digioOn()) throw new ApiError(503, 'DIGIO_OFF', 'Signing with Digio is not switched on yet');
  const res = await fetch(config.digio.api + path, {
    method,
    headers: {authorization: auth(), ...(body ? {'content-type': 'application/json'} : {})},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  }).catch((err) => {
    alertTeam('digio', `${method} ${path}: ${err.message}`);
    throw new ApiError(502, 'DIGIO_FAILED', 'Digio did not answer. Try again in a minute.');
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('digio capital', method, path, res.status, json.code, json.message);
    if (res.status >= 500) alertTeam('digio', `${method} ${path} answered ${res.status}`);
    throw new ApiError(502, 'DIGIO_FAILED', json.message || 'Digio did not answer. Try again in a minute.');
  }
  return json;
}

/** Sends a bill or loan document for Aadhaar eSign, e-stamped when a stamp tag is set. `callback` makes it idempotent. */
export async function signRequest({fileName, pdf, signer, name, reason, callback}) {
  const r = await call('POST', '/v2/client/document/uploadpdf', {
    file_name: fileName,
    file_data: pdf.toString('base64'),
    callback,
    signers: [{identifier: signer, name, reason, sign_type: 'aadhaar'}],
    expire_in_days: 10,
    display_on_page: 'last',
    notify_signers: false,
    send_sign_link: false,
    generate_access_token: true,
    ...(config.digio.estampTag && {
      estamp_request: {tags: {[config.digio.estampTag]: 1}, sign_on_page: 'first', note_on_page: 'first'},
    }),
  });
  return {id: r.id, token: r.access_token?.id};
}

/** 'completed' once signed. */
export const documentStatus = async (id) =>
  lower((await call('GET', `/v2/client/document/${encodeURIComponent(id)}`)).agreement_status);

/** A new eNACH mandate the person authorises in Digio's SDK with their bank. */
export async function createMandate({userId, identifier, name, maxAmount}) {
  if (!mandateOn()) throw new ApiError(503, 'MANDATE_OFF', 'Bank auto-pay is not switched on yet');
  const r = await call('POST', '/v3/client/mandate/create_form', {
    customer_identifier: identifier,
    auth_mode: 'api',
    mandate_type: 'create',
    corporate_config_id: config.digio.nachConfigId,
    generate_access_token: true,
    mandate_data: {
      customer_name: name,
      customer_ref_number: `CAP${userId}`,
      maximum_amount: maxAmount / 100,
      instrument_type: 'debit',
      is_recurring: true,
      frequency: 'Adhoc',
      management_category: 'L001', // loan instalment
      first_collection_date: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
    },
  });
  return {id: r.id, token: r.access_token?.id};
}

/** 'active' (with its UMRN) once the bank registers it. */
export async function mandateStatus(id) {
  const r = await call('GET', `/v3/client/mandate/${encodeURIComponent(id)}`);
  const s = lower(r.state ?? r.status);
  return {
    status: ['register_success', 'active', 'success'].includes(s)
      ? 'active'
      : s.includes('fail')
        ? 'failed'
        : 'requested',
    umrn: r.umrn,
  };
}

/** Presents one debit on an active mandate. `ref` is unique per try, so Digio never takes the same try twice. */
export async function debitMandate({umrn, amount, ref}) {
  const r = await call('POST', '/v3/client/nach_debit/scheduled_debit', {
    umrn,
    amount: amount / 100,
    settlement_date: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
    corporate_config_id: config.digio.nachConfigId,
    reference_id: ref,
  });
  return {id: r.id};
}

/** 'paid', 'failed' or 'pending'. */
export async function debitStatus(id) {
  const s = lower((await call('GET', `/v3/client/nach_debit/${encodeURIComponent(id)}`)).state);
  return ['success', 'paid', 'settled'].includes(s)
    ? 'paid'
    : ['failed', 'rejected', 'returned'].includes(s)
      ? 'failed'
      : 'pending';
}
