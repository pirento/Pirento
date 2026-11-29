// Capital service: Pirento Capital. Udhar at shops on a Bharat ID, a Pirento credit score with five risk stages and
// a limit that grows with history, P2P udhar between people, monthly bills collected from the wallet or the bank,
// and defaults that suspend the Bharat ID until paid.
import {createApp, finish, requireAuth, start} from '@pirento/shared/server';
import {config} from './config.js';
import {startJobs} from './lib/jobs.js';
import {businessRoutes} from './routes/business.routes.js';
import {enrolRoutes} from './routes/enrol.routes.js';
import {joinRoutes, teamRoutes} from './routes/team.routes.js';
import {internalRoutes} from './routes/internal.routes.js';
import {meRoutes} from './routes/me.routes.js';
import {p2pRoutes} from './routes/p2p.routes.js';
import {shopRoutes} from './routes/shop.routes.js';
import {staffRoutes} from './routes/staff.routes.js';

const app = createApp('capital', {jsonLimit: '6mb'}); // an insurance policy comes as base64 in JSON
app.use(internalRoutes, businessRoutes); // the public business request needs no sign-in
// The team and reports (signed in) and a shop's public name for its QR page (not).
app.use((req, res, next) => (req.path.startsWith('/business/shops/') ? teamRoutes(req, res, next) : next()));
// Not behind requireBharatId: someone whose ID is suspended over a default must still see and pay their bill.
app.use(requireAuth);
app.use(staffRoutes, meRoutes, shopRoutes, enrolRoutes, teamRoutes, joinRoutes, p2pRoutes);

start(finish(app), {name: 'capital', port: config.port, mongoUri: config.mongoUri});
startJobs();
