// The two filing providers. An ERI (e-return intermediary) files income tax returns for a taxpayer who added it with an
// OTP from the income tax department; a GSP (GST Suvidha Provider) saves and files GST returns in a session the
// taxpayer opens with an OTP, and files with an EVC OTP to the authorised signatory. Each is switched on by its keys.
// shortcut: our own request shapes, modelled on the department's ERI services and GSTN's return APIs, until the
// chosen ERI's and GSP's docs arrive; map each call here then, nothing outside this file changes.
import {ApiError, alertTeam} from '@pirento/shared/server';
import {config, eriOn, gspOn} from '../config.js';

async function call(name, on, base, headers, method, path, body) {
  if (!on())
    throw new ApiError(
      503,
      `${name.toUpperCase()}_OFF`,
      `Filing through the ${name.toUpperCase()} is not switched on yet`,
    );
  const res = await fetch(base + path, {
    method,
    headers: {...headers, ...(body ? {'content-type': 'application/json'} : {})},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  }).catch((err) => {
    alertTeam(name, `${method} ${path}: ${err.message}`);
    throw new ApiError(
      502,
      `${name.toUpperCase()}_FAILED`,
      'The filing service did not answer. Try again in a minute.',
    );
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status >= 500) alertTeam(name, `${method} ${path} answered ${res.status}`);
    // A wrong OTP or a return the portal refused is the person's to fix, so its words go to them.
    throw new ApiError(res.status >= 500 ? 502 : 400, `${name.toUpperCase()}_REFUSED`, out.message || 'Refused');
  }
  return out;
}

const eri = (method, path, body) =>
  call(
    'eri',
    eriOn,
    config.eri.url,
    {authorization: `Bearer ${config.eri.key}`, 'x-eri-id': config.eri.id},
    method,
    path,
    body,
  );
const gsp = (method, path, body) =>
  call(
    'gsp',
    gspOn,
    config.gsp.url,
    {authorization: `Bearer ${config.gsp.key}`, 'x-gsp-client': config.gsp.id},
    method,
    path,
    body,
  );

export const itd = {
  /** The department texts the taxpayer an OTP to add Pirento's ERI as their intermediary. */
  addClient: ({pan, dob}) => eri('POST', '/clients/otp', {pan, dob}).then((r) => ({txnId: r.txnId})),
  verifyClient: ({txnId, otp}) => eri('POST', '/clients/verify', {txnId, otp}),
  /** What the department already knows for the year (salary, TDS, interest …), in rupees. */
  prefill: ({pan, ay}) => eri('GET', `/prefill?pan=${encodeURIComponent(pan)}&ay=${encodeURIComponent(ay)}`),
  submit: (r) => eri('POST', '/returns', r).then((x) => ({token: x.token})),
  /** E-verification by an Aadhaar OTP to the taxpayer; the acknowledgement number comes back once verified. */
  everifyStart: ({pan, token}) => eri('POST', '/returns/everify/otp', {pan, token}).then((r) => ({txnId: r.txnId})),
  everify: ({txnId, otp}) => eri('POST', '/returns/everify', {txnId, otp}).then((r) => ({ack: r.ackNo})),
};

export const gstn = {
  /** GSTN texts the registered mobile an OTP; the session's token lasts a few hours. */
  otp: ({gstin, username}) => gsp('POST', '/auth/otp', {gstin, username}).then((r) => ({txnId: r.txnId})),
  token: ({txnId, otp}) =>
    gsp('POST', '/auth/token', {txnId, otp}).then((r) => ({
      token: r.authToken,
      expiresIn: Number(r.expiresIn) || 21600,
    })),
  save: ({form, gstin, period, data, token}) =>
    gsp('PUT', `/returns/${form}`, {gstin, ret_period: period, data, authToken: token}),
  submit: ({form, gstin, period, token}) =>
    gsp('POST', `/returns/${form}/submit`, {gstin, ret_period: period, authToken: token}),
  /** The EVC OTP goes to the authorised signatory's mobile; filing with it returns the ARN. */
  evcStart: ({form, gstin, period, pan, token}) =>
    gsp('POST', `/returns/${form}/evc/otp`, {gstin, ret_period: period, pan, authToken: token}).then((r) => ({
      txnId: r.txnId,
    })),
  file: ({form, gstin, period, txnId, otp, token}) =>
    gsp('POST', `/returns/${form}/file`, {gstin, ret_period: period, txnId, otp, authToken: token}).then((r) => ({
      ack: r.arn,
    })),
};
