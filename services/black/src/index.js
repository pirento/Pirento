// Black service: Pirento Black's self-serve tools. Documents made with Pirento AI (watermarked preview, e-stamp,
// Aadhaar eSign, a verification code), and the books, invoices, GST and ITR filings and the audit review.
import {createApp, finish, requireAuth, start} from '@pirento/shared/server';
import {config} from './config.js';
import {docRoutes} from './routes/docs.routes.js';
import {internalRoutes} from './routes/internal.routes.js';
import {publicRoutes} from './routes/public.routes.js';
import {staffRoutes} from './routes/staff.routes.js';
import {startJobs} from './lib/jobs.js';

const app = createApp('black');
app.use(internalRoutes, publicRoutes);
app.use(requireAuth);
app.use(staffRoutes, docRoutes);

start(finish(app), {name: 'black', port: config.port, mongoUri: config.mongoUri});
startJobs();
