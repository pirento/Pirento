// AI service (Pirento AI): an assistant on Claude that knows the catalog and the team's knowledge base, reads a
// person's own account across Pirento through a tool, with saved chats, a daily allowance and paid plans; plus
// one-shot jobs for the other services (Intern tasks and reviews, support reply drafts); and the learning loop that
// turns what went wrong and the team's corrections into lessons the team approves.
import {createApp, finish, requireAuth, start} from '@pirento/shared/server';
import {config} from './config.js';
import {internalRoutes} from './routes/internal.routes.js';
import {chatRoutes, publicRoutes} from './routes/chat.routes.js';
import {staffRoutes} from './routes/staff.routes.js';
import {assistRoutes} from './routes/assist.routes.js';
import {startRenewals} from './lib/renew.js';
import {startLearning} from './lib/learning.js';
import {runJob} from './lib/jobs.js';
import {startWeekly} from './lib/weekly.js';
import {startBudgetWatch} from './lib/costs.js';

// A chat message may carry one PDF or photo (5 MB, base64), so bodies here can be larger than elsewhere.
const app = createApp('ai', {jsonLimit: '8mb'});
// Internal routes go first: they carry the service key, not a user's token.
app.use(internalRoutes, publicRoutes, staffRoutes, assistRoutes);
app.use(requireAuth);
app.use(chatRoutes);

start(finish(app), {name: 'ai', port: config.port, mongoUri: config.mongoUri});
startRenewals(); // AI plans the person set to renew from their wallet
startLearning(runJob); // once a day: lessons from what went wrong, for the team to approve
startWeekly(); // Sunday: the weekly note for those who switched it on, through a Message Batch
startBudgetWatch(); // hourly: today's estimated spend against admin's daily budget
