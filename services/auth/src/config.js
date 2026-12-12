// The auth service's settings, read from the environment with safe defaults for local work.
import {env, isProduction} from '@pirento/shared/server';

// Services that keep personal data, in the order account deletion asks them to forget it.
const DATA_SERVICES = [
  ['green', 'GREEN_URL', 'http://127.0.0.1:4010'], // first: it refuses while credits are held
  ['capital', 'CAPITAL_URL', 'http://127.0.0.1:4011'], // refuses while a Capital bill is open
  ['wallet', 'WALLET_URL', 'http://127.0.0.1:4002'], // refuses while a withdrawal is still being paid
  ['identity', 'IDENTITY_URL', 'http://127.0.0.1:4005'],
  ['vault', 'VAULT_URL', 'http://127.0.0.1:4007'],
  ['ai', 'AI_URL', 'http://127.0.0.1:4009'],
  ['learning', 'LEARNING_URL', 'http://127.0.0.1:4006'],
  ['orders', 'ORDERS_URL', 'http://127.0.0.1:4004'],
  ['support', 'SUPPORT_URL', 'http://127.0.0.1:4008'],
  ['black', 'BLACK_URL', 'http://127.0.0.1:4012'],
];

// Everything the auth service reads from the environment, in one place.
export const config = {
  port: Number(env('PORT', 4001)),
  mongoUri: env('MONGO_URI', 'mongodb://127.0.0.1:27017/pirento_auth'),
  isProduction: isProduction(),

  otpLifetimeMs: 10 * 60_000,
  otpMaxAttempts: 5,
  // A fresh code at most every 30 seconds per email. Test runs set OTP_RESEND_SECONDS=0.
  otpResendAfterMs: Number(env('OTP_RESEND_SECONDS', 30)) * 1000,

  accessTokenLife: '15m',
  refreshDays: 30,
  // A staff sign-in lasts this long however often it refreshes; then the staffer signs in again.
  staffSessionHours: Number(env('STAFF_SESSION_HOURS', 12)),
  // The staff door asks for a code sent to the work email after the password (off only for a local demo).
  staffTwoStep: env('STAFF_TWO_STEP', 'on') !== 'off',
  refreshCookie: 'pirento_rt',

  walletUrl: env('WALLET_URL', 'http://127.0.0.1:4002'),
  identityUrl: env('IDENTITY_URL', 'http://127.0.0.1:4005'),
  ordersUrl: env('ORDERS_URL', 'http://127.0.0.1:4004'),
  siteUrl: env('SITE_URL', 'http://localhost:5173').replace(/\/$/, ''), // links in emails and texts
  /** Google sign-in shows only when this is set (a Google Identity Services web client id). */
  googleClientId: env('GOOGLE_CLIENT_ID', ''),
  /** The first staff sign-in: a superadmin seeded at boot when both are set. */
  superadminStaffId: env('SUPERADMIN_STAFF_ID', ''),
  superadminPassword: env('SUPERADMIN_PASSWORD', ''),
  /** A test customer (user ID + password) seeded at boot when both are set; leave empty on the live site. */
  testUserId: env('TEST_USER_ID', ''),
  testUserPassword: env('TEST_USER_PASSWORD', ''),
  /** Services that keep personal data and forget it when an account is deleted. */
  forgetUrls: () => DATA_SERVICES.map(([, key, url]) => env(key, url)),
  // Where admin's account page reads each product's short summary (/internal/assistant, as Pirento AI does).
  overviewUrls: () =>
    DATA_SERVICES.filter(([name]) => !['ai', 'black'].includes(name)).map(([name, key, url]) => [name, env(key, url)]),
  /** The same services by name, for a person's data download (Vault apart: it opens only with the PIN). */
  exportUrls: () => DATA_SERVICES.filter(([name]) => name !== 'vault').map(([name, key, url]) => [name, env(key, url)]),

  /** Emails promoted to superadmin on sign-in: the way to bootstrap the first admin. */
  superadminEmails: () =>
    env('SUPERADMIN_EMAILS', '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
};
