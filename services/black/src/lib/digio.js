// The Digio calls a Pirento Black document needs: one sign request for every party (Aadhaar eSign) carrying the
// e-stamp the person chose (a Digio stamp tag of that state and value, bought from Pirento's Digio stock), where it
// stands, and the signed PDF; and the eNACH mandate and debits that take a professional's daily bill from their bank.
import {ApiError, alertTeam} from '@pirento/shared/server';
import {config, digioOn} from '../config.js';

const auth = () => `Basic ${Buffer.from(`${config.digio.clientId}:${config.digio.clientSecret}`).toString('base64')}`;

async function call(method, path, body, {raw = false} = {}) {
  if (!digioOn()) throw new ApiError(503, 'DIGIO_OFF', 'Signing and e-stamps with Digio are not switched on yet');
  const res = await fetch(config.digio.api + path, {
    method,
    headers: {authorization: auth(), ...(body ? {'content-type': 'application/json'} : {})},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  }).catch((err) => {
    alertTeam('digio', `${method} ${path}: ${err.message}`);
    throw new ApiError(502, 'DIGIO_FAILED', 'Digio did not answer. Try again in a minute.');
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    console.error('digio black', method, path, res.status, err.code, err.message);
    if (res.status >= 500) alertTeam('digio', `${method} ${path} answered ${res.status}`);
    throw new ApiError(502, 'DIGIO_FAILED', err.message || 'Digio did not answer. Try again in a minute.');
  }
  return raw ? res : res.json();
}

/** Sends the PDF for every signer's Aadhaar eSign, with the e-stamp of `stampTag` on its first page when given. */
export async function signRequest({fileName, pdf, signers, reason, callback, stampTag}) {
  const r = await call('POST', '/v2/client/document/uploadpdf', {
    file_name: fileName,
    file_data: pdf.toString('base64'),
    callback,
    signers: signers.map((s) => ({identifier: s.mobile, name: s.name, reason, sign_type: 'aadhaar'})),
    expire_in_days: 10,
    display_on_page: 'last',
    notify_signers: true,
    send_sign_link: true,
    ...(stampTag && {estamp_request: {tags: {[stampTag]: 1}, sign_on_page: 'first', note_on_page: 'first'}}),
  });
  return {id: r.id};
}

/** 'completed' once every party has signed. */
export const documentStatus = async (id) =>
  String((await call('GET', `/v2/client/document/${encodeURIComponent(id)}`)).agreement_status ?? '').toLowerCase();

/** The signed (and stamped) PDF's bytes. */
export const signedPdf = async (id) =>
  Buffer.from(
    await (
      await call('GET', `/v2/client/document/download?document_id=${encodeURIComponent(id)}`, null, {raw: true})
    ).arrayBuffer(),
  );

const lower = (s) => String(s ?? '').toLowerCase();

/** A new eNACH mandate a professional authorises in Digio's SDK with their bank, for their daily bills. */
export async function createMandate({proId, identifier, name, maxAmount}) {
  const r = await call('POST', '/v3/client/mandate/create_form', {
    customer_identifier: identifier,
    auth_mode: 'api',
    mandate_type: 'create',
    corporate_config_id: config.digio.nachConfigId,
    generate_access_token: true,
    mandate_data: {
      customer_name: name,
      customer_ref_number: `BLK${proId}`,
      maximum_amount: maxAmount / 100,
      instrument_type: 'debit',
      is_recurring: true,
      frequency: 'Adhoc',
      management_category: 'U099', // shortcut: "others"; confirm the category with Digio for a services bill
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

/** Presents one debit; `ref` is unique per try, so Digio never takes the same try twice. */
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
