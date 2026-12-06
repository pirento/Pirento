// Wallet moves for Pirento Black. Each carries a ref made from what it pays for, so a retry moves the money once.
import {callService} from '@pirento/shared/server';
import {config} from '../config.js';

export const debit = (userId, amount, ref, note) =>
  callService(config.walletUrl, '/internal/debit', {userId, amount, ref, note});
export const credit = (userId, amount, ref, note) =>
  callService(config.walletUrl, '/internal/credit', {userId, amount, ref, note});
