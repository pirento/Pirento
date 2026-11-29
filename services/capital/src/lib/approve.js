// Every approval in Pirento Capital is made with the person's Bharat ID: up to the team's amount with the PIN and
// the date of birth, above it with an Aadhaar OTP on Digio (opened for that one approval). Wrong tries count
// towards the PIN's lockout, as signing in does.
import {ApiError, callService, conflict} from '@pirento/shared/server';
import {config} from '../config.js';
import {AadhaarCheck} from '../models/AadhaarCheck.js';
import {settings} from '../models/Settings.js';

const MINUTES = 15;

/** Whether an amount (paise) needs the Aadhaar OTP. */
export const needsAadhaar = async (amount) => amount > (await settings()).aadhaarAbove;

/** Opens an Aadhaar OTP check for one approval; the browser runs it in Digio's SDK with what comes back. */
export async function startAadhaar(userId, ref) {
  const r = await callService(config.identityUrl, '/internal/capital/aadhaar/start', {
    userId,
    ref: `${ref}-${Date.now().toString(36)}`,
  });
  await AadhaarCheck.findOneAndUpdate(
    {userId, ref},
    {$set: {provider: r.provider, requestId: r.requestId, expiresAt: new Date(Date.now() + MINUTES * 60_000)}},
    {upsert: true},
  );
  return {id: r.requestId, token: r.token, identifier: r.identifier};
}

/**
 * Confirms an approval: the PIN and date of birth (`proof.pin`, `proof.dob`), or the Aadhaar OTP check opened for
 * this `ref` when the amount needs it. Throws unless it holds. A passed Aadhaar check is used once.
 */
export async function confirm(userId, proof, amount, ref) {
  if (await needsAadhaar(amount)) {
    const check = await AadhaarCheck.findOne({userId, ref}).lean();
    if (!check)
      throw new ApiError(400, 'NEEDS_AADHAAR', 'This amount is approved with an Aadhaar OTP. Start it first.');
    const {outcome, reason} = await callService(config.identityUrl, '/internal/capital/aadhaar/outcome', {
      userId,
      provider: check.provider,
      requestId: check.requestId,
    });
    if (outcome !== 'passed')
      throw conflict(
        'AADHAAR_NOT_PASSED',
        outcome === 'pending' ? 'The Aadhaar OTP is not finished yet' : reason || 'The Aadhaar OTP did not pass',
      );
    await AadhaarCheck.deleteOne({_id: check._id});
    return 'aadhaar';
  }
  if (!/^\d{6}$/.test(proof?.pin ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(proof?.dob ?? ''))
    throw new ApiError(400, 'NEEDS_PIN', 'Enter your Bharat ID PIN and date of birth');
  await callService(config.identityUrl, '/internal/pin-verify', {userId, pin: proof.pin, dob: proof.dob});
  return 'pin';
}
