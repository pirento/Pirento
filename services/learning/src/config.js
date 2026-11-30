// The learning service's settings, read from the environment with safe defaults for local work.
import {EXAM_RULES} from '@pirento/shared';
import {env, keyFrom} from '@pirento/shared/server';

const digioSandbox = env('DIGIO_ENV', 'sandbox') !== 'production';

export const config = {
  port: Number(env('PORT', 4006)),
  mongoUri: env('MONGO_URI', 'mongodb://127.0.0.1:27017/pirento_learning'),
  retryAfterHours: EXAM_RULES.retryHours, // a failed (or abandoned) exam can be taken again after a day
  fileKey: keyFrom(env('LEARNING_FILE_KEY', 'dev-only-learning-file-key')), // resumes at rest
  maxResumeBytes: 2 * 1024 * 1024,
  walletUrl: env('WALLET_URL', 'http://127.0.0.1:4002'), // stipends and referral credit
  siteUrl: env('SITE_URL', 'http://localhost:5173').replace(/\/$/, ''), // links in letters
  // Offer letters signed with Aadhaar eSign on Digio; off until the keys are set.
  digio: {
    clientId: env('DIGIO_CLIENT_ID', ''),
    clientSecret: env('DIGIO_CLIENT_SECRET', ''),
    api: env('DIGIO_URL', digioSandbox ? 'https://ext.digio.in:444' : 'https://api.digio.in'),
  },
};

export const digioOn = () => Boolean(config.digio.clientId && config.digio.clientSecret);
