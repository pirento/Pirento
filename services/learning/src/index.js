// Learning service (Pirento Intern): tracks, lessons, the timed final exam, certificates, openings, companies,
// the internship pipeline, and the paid programme (classes, videos, AI-set tasks, paid work).
import {createApp, finish, start} from '@pirento/shared/server';
import {config} from './config.js';
import {internalRoutes} from './routes/internal.routes.js';
import {publicRoutes} from './routes/public.routes.js';
import {lessonRoutes} from './routes/lesson.routes.js';
import {examRoutes} from './routes/exam.routes.js';
import {staffRoutes} from './routes/staff.routes.js';
import {courseRoutes} from './routes/course.routes.js';
import {applicantRoutes} from './routes/applicant.routes.js';
import {openingRoutes} from './routes/opening.routes.js';
import {programRoutes} from './routes/program.routes.js';
import {programStaffRoutes} from './routes/programStaff.routes.js';
import {startNoticeJobs} from './lib/noticeJobs.js';
import {growthRoutes} from './routes/growth.routes.js';
import {growthStaffRoutes} from './routes/growthStaff.routes.js';
import {internshipRoutes} from './routes/internship.routes.js';
import {talentRoutes} from './routes/talent.routes.js';
import {collegeRoutes} from './routes/college.routes.js';

const app = createApp('learning');
// examRoutes requires sign-in for everything after it, so it stays last.
app.use(
  internalRoutes,
  publicRoutes,
  growthRoutes, // the public portfolio, then the person's own growth
  internshipRoutes, // offer letter, weekly reports, experience letter, rating (before applicantRoutes)
  talentRoutes,
  collegeRoutes,
  growthStaffRoutes,
  lessonRoutes,
  applicantRoutes,
  openingRoutes,
  programRoutes,
  programStaffRoutes,
  courseRoutes,
  staffRoutes,
  examRoutes,
);

start(finish(app), {name: 'learning', port: config.port, mongoUri: config.mongoUri});
startNoticeJobs(); // classes about to start, tasks due, places ending
