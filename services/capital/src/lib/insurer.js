// The insurer's API, through which every Capital borrower buys credit cover: a quote for an amount of cover, then
// the policy issued against a reference that makes a retry safe. Off until INSURER_URL and INSURER_KEY are set.
// shortcut: the paths and fields are Pirento's own contract (the local stand-in answers it); map them to the
// insurer's real API in this one file once its documentation arrives.
import {ApiError, alertTeam} from '@pirento/shared/server';
import {config, insurerOn} from '../config.js';

async function call(method, path, body, reference) {
  if (!insurerOn())
    throw new ApiError(503, 'INSURANCE_OFF', 'Buying insurance through Pirento Capital is not open yet');
  const res = await fetch(config.insurer.url + path, {
    method,
    headers: {
      authorization: `Bearer ${config.insurer.key}`,
      ...(body ? {'content-type': 'application/json'} : {}),
      ...(reference ? {'idempotency-key': reference} : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  }).catch((err) => {
    alertTeam('insurer', `${method} ${path}: ${err.message}`);
    throw new ApiError(502, 'INSURER_FAILED', 'The insurer did not answer. Try again in a minute.');
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('insurer', method, path, res.status, json.code, json.message);
    if (res.status >= 500) alertTeam('insurer', `${method} ${path} answered ${res.status}`);
    throw new ApiError(res.status >= 500 ? 502 : 400, 'INSURER_REFUSED', json.message || 'The insurer refused this');
  }
  return json;
}

const quoteOf = (r) => ({quoteId: r.quote_id, cover: r.cover_paise, premium: r.premium_paise, validTill: r.valid_till});

/** A year of credit cover for `cover` paise, for this holder. */
export const quote = async ({cover, holder}) =>
  quoteOf(
    await call('POST', '/quotes', {
      product: 'credit-shield',
      cover_paise: cover,
      term_months: 12,
      holder: {name: holder.name, mobile: holder.mobile, bharat_id: holder.bharatId},
    }),
  );

/** A quote as the insurer holds it, so the premium charged is never one the browser sent. */
export const getQuote = async (quoteId) => quoteOf(await call('GET', `/quotes/${encodeURIComponent(quoteId)}`));

/** Issues the policy for a paid quote. The same reference returns the same policy. */
export async function issue({quoteId, reference}) {
  const r = await call('POST', '/policies', {quote_id: quoteId, reference}, reference);
  return {policyNo: r.policy_no, startsOn: r.starts_on, expiresOn: r.ends_on};
}
