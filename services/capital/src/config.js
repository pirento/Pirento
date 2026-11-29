// The capital service's settings, read from the environment with safe defaults for local work.
import {env, isProduction, keyFrom} from '@pirento/shared/server';

const digioSandbox = env('DIGIO_ENV', 'sandbox') !== 'production';

export const config = {
  port: Number(env('PORT', 4011)),
  mongoUri: env('MONGO_URI', 'mongodb://127.0.0.1:27017/pirento_capital'),
  authUrl: env('AUTH_URL', 'http://127.0.0.1:4001'), // finding a customer, OTP codes
  walletUrl: env('WALLET_URL', 'http://127.0.0.1:4002'), // every bill and loan moves wallet money
  identityUrl: env('IDENTITY_URL', 'http://127.0.0.1:4005'), // live KYC, the PIN, and the hold on a default
  fileKey: keyFrom(env('CAPITAL_FILE_KEY', 'dev-only-capital-key')), // insurance policy documents, sealed
  // Udhar, bills and P2P. On by default off production; production needs CAPITAL_LENDING=on once legal has signed off.
  lendingOn: env('CAPITAL_LENDING', isProduction() ? 'off' : 'on') === 'on',
  /** Digio: Aadhaar eSign with e-stamp for big bills and loans, and the eNACH mandate that collects from the bank. */
  digio: {
    clientId: env('DIGIO_CLIENT_ID', ''),
    clientSecret: env('DIGIO_CLIENT_SECRET', ''),
    environment: digioSandbox ? 'sandbox' : 'production',
    api: env('DIGIO_URL', digioSandbox ? 'https://ext.digio.in:444' : 'https://api.digio.in'),
    sdk: digioSandbox ? 'https://ext.digio.in/sdk/v11/digio.js' : 'https://app.digio.in/sdk/v11/digio.js',
    estampTag: env('DIGIO_ESTAMP_TAG', ''),
    nachConfigId: env('DIGIO_NACH_CONFIG', ''), // the corporate config id of Pirento's eNACH set-up on Digio
  },
};

export const digioOn = () => Boolean(config.digio.clientId && config.digio.clientSecret);
export const mandateOn = () => digioOn() && Boolean(config.digio.nachConfigId);
