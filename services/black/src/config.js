// The black service's settings, read from the environment with safe defaults for local work.
import {env, keyFrom} from '@pirento/shared/server';

const digioSandbox = env('DIGIO_ENV', 'sandbox') !== 'production';

export const config = {
  port: Number(env('PORT', 4012)),
  mongoUri: env('MONGO_URI', 'mongodb://127.0.0.1:27017/pirento_black'),
  fileKey: keyFrom(env('BLACK_FILE_KEY', 'dev-only-black-file-key')), // finished documents, statements at rest
  siteUrl: env('SITE_URL', 'http://localhost:5173'),
  walletUrl: env('WALLET_URL', 'http://127.0.0.1:4002'), // documents and filings are paid from the wallet
  aiUrl: env('AI_URL', 'http://127.0.0.1:4009'), // questions, drafts, reading statements, the audit review
  ordersUrl: env('ORDERS_URL', 'http://127.0.0.1:4004'), // wallet sales are invoiced there
  digio: {
    clientId: env('DIGIO_CLIENT_ID', ''),
    clientSecret: env('DIGIO_CLIENT_SECRET', ''),
    api: env('DIGIO_URL', digioSandbox ? 'https://ext.digio.in:444' : 'https://api.digio.in'),
    environment: digioSandbox ? 'sandbox' : 'production',
    sdk: digioSandbox ? 'https://ext.digio.in/sdk/v11/digio.js' : 'https://app.digio.in/sdk/v11/digio.js',
    nachConfigId: env('DIGIO_NACH_CONFIG', ''), // Pirento's eNACH set-up on Digio, for professionals' daily bills
  },
  // shortcut: our own contracts for the ERI (income tax) and the GSP (GST) until the providers' docs and keys arrive.
  eri: {url: env('ERI_URL', ''), id: env('ERI_ID', ''), key: env('ERI_KEY', '')},
  gsp: {url: env('GSP_URL', ''), id: env('GSP_CLIENT_ID', ''), key: env('GSP_KEY', '')},
};

export const eriOn = () => Boolean(config.eri.url && config.eri.key);
export const gspOn = () => Boolean(config.gsp.url && config.gsp.key);
export const digioOn = () => Boolean(config.digio.clientId && config.digio.clientSecret);
export const mandateOn = () => digioOn() && Boolean(config.digio.nachConfigId);
