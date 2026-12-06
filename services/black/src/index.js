// Black service: Pirento Black's self-serve tools. Documents made with Pirento AI (watermarked preview, e-stamp,
// Aadhaar eSign, a verification code), and the books, invoices, GST and ITR filings and the audit review.
import {createApp, finish, requireAuth, start} from '@pirento/shared/server';
import {config} from './config.js';
import {bookRoutes} from './routes/books.routes.js';
import {docRoutes} from './routes/docs.routes.js';
import {actAs} from './lib/practice.js';
import {proRoutes} from './routes/pro.routes.js';
import {internalRoutes} from './routes/internal.routes.js';
import {publicRoutes} from './routes/public.routes.js';
import {filingRoutes} from './routes/filing.routes.js';
import {reportRoutes} from './routes/reports.routes.js';
import {staffRoutes} from './routes/staff.routes.js';
import {startJobs} from './lib/jobs.js';

const app = createApp('black', {jsonLimit: '8mb'}); // uploads come as base64 JSON
app.use(internalRoutes, publicRoutes);
app.use(requireAuth);
app.use(staffRoutes, proRoutes);
// A professional may act on a client's books (x-black-client); everything after this reads req.owner.
app.use(actAs, docRoutes, bookRoutes, reportRoutes, filingRoutes);

start(finish(app), {name: 'black', port: config.port, mongoUri: config.mongoUri});
startJobs();
