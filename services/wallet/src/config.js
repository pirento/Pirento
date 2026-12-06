// The wallet service's settings, read from the environment with safe defaults for local work.
import {env, isProduction} from '@pirento/shared/server';

export const config = {
  port: Number(env('PORT', 4002)),
  // PostgreSQL (Aurora in production). Money moves in SQL transactions with a balance that can never go below 0.
  databaseUrl: env('DATABASE_URL', 'postgres://pirento:pirento@127.0.0.1:5432/pirento_wallet'),
  databaseSsl: process.env.DATABASE_SSL === 'true',
  poolSize: Number(env('PG_POOL', 20)),
  // A manual adjustment above this many rupees waits for a second finance person or superadmin.
  adjustSoloRupees: Number(env('WALLET_ADJUST_SOLO', 5000)),
  ordersUrl: env('ORDERS_URL', 'http://127.0.0.1:4004'), // invoices for sales paid from the wallet
  // Test money is refused in production unless someone switches it on on purpose.
  testTopupAllowed: () => !isProduction() || process.env.ALLOW_TEST_TOPUP === 'true',
};
