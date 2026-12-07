// Auth service: sign-in (email code, Bharat ID, Google, staff door), sessions, profiles, roles and the audit trail.
import {MINUTE, createApp, finish, runEvery, start} from '@pirento/shared/server';
import {config} from './config.js';
import {otpRoutes} from './routes/otp.routes.js';
import {sessionRoutes} from './routes/session.routes.js';
import {meRoutes} from './routes/me.routes.js';
import {adminRoutes} from './routes/admin.routes.js';
import {noticeRoutes} from './routes/notice.routes.js';
import {internalRoutes} from './routes/internal.routes.js';
import {doorRoutes} from './routes/door.routes.js';
import {accountRoutes} from './routes/account.routes.js';
import {familyRoutes} from './routes/family.routes.js';
import {seedSuperadmin, seedTestCustomer} from './lib/seed.js';
import {sweepQueue} from './lib/notices.js';

const app = createApp('auth');
app.use(
  otpRoutes,
  doorRoutes,
  accountRoutes,
  sessionRoutes,
  familyRoutes,
  meRoutes,
  adminRoutes,
  noticeRoutes,
  internalRoutes,
);

await start(finish(app), {name: 'auth', port: config.port, mongoUri: config.mongoUri});
await seedSuperadmin();
await seedTestCustomer();
runEvery('notice queue', 5 * MINUTE, sweepQueue); // texts held by quiet hours go in the morning
