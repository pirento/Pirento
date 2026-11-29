// Wallet moves for Capital, and the Bharat ID PIN check. Each move carries a ref from its bill or loan, so a retry
// moves the money once.
import {callService} from '@pirento/shared/server';
import {config} from '../config.js';

export const transfer = (from, to, amount, ref, note) =>
  callService(config.walletUrl, '/internal/transfer', {from, to, amount, ref, note});
export const credit = (userId, amount, ref, note) =>
  callService(config.walletUrl, '/internal/credit', {userId, amount, ref, note});
export const debit = (userId, amount, ref, note) =>
  callService(config.walletUrl, '/internal/debit', {userId, amount, ref, note});

/** Throws the identity service's refusal (wrong PIN, locked) unless the PIN is the person's own. */
export const checkPin = (userId, pin) => callService(config.identityUrl, '/internal/pin-verify', {userId, pin});

export const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
