// Wallet moves for Capital. Each move carries a ref from its bill or loan, so a retry
// moves the money once.
import {callService} from '@pirento/shared/server';
import {config} from '../config.js';

export const transfer = (from, to, amount, ref, note) =>
  callService(config.walletUrl, '/internal/transfer', {from, to, amount, ref, note});
export const credit = (userId, amount, ref, note) =>
  callService(config.walletUrl, '/internal/credit', {userId, amount, ref, note});
export const debit = (userId, amount, ref, note) =>
  callService(config.walletUrl, '/internal/debit', {userId, amount, ref, note});

export const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
