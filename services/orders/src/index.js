// Orders service: checkout, payments (wallet and Razorpay), the staff work
// queue, Pirento One referrals and public completion codes.
import {createApp, finish, start} from '@pirento/shared/server';
import {config} from './config.js';
import {publicRoutes} from './routes/public.routes.js';
import {partnerRoutes} from './routes/partner.routes.js';
import {oneRoutes} from './routes/one.routes.js';
import {staffRoutes} from './routes/staff.routes.js';
import {numbersRoutes} from './routes/numbers.routes.js';
import {paymentRoutes} from './routes/payment.routes.js';
import {customerRoutes} from './routes/customer.routes.js';
import {couponRoutes} from './routes/coupon.routes.js';
import {internalRoutes} from './routes/internal.routes.js';
import {fileRoutes} from './routes/file.routes.js';
import {aiRoutes} from './routes/ai.routes.js';
import {greenRoutes} from './routes/green.routes.js';
import {shipmentRoutes} from './routes/shipment.routes.js';
import {startShipmentTracker} from './lib/shipments.js';
import {startInvoiceSweep} from './lib/invoices.js';
import {invoiceRoutes} from './routes/invoice.routes.js';
import {disputeRoutes} from './routes/dispute.routes.js';
import {startDisputeJobs} from './lib/disputes.js';
import {reconRoutes} from './routes/recon.routes.js';
import {startRecon} from './lib/recon.js';
import {legalRoutes} from './routes/legal.routes.js';
import {giftoxRoutes} from './routes/giftox.routes.js';
import {greenPlusRoutes} from './routes/greenPlus.routes.js';
import {passRoutes} from './routes/pass.routes.js';
import {referralRoutes} from './routes/referral.routes.js';
import {startNoticeJobs} from './lib/noticeJobs.js';
import {startRollups} from './lib/rollups.js';

const app = createApp('orders');
// Order matters: the fixed paths (/partner, /staff) must come before /:id.
app.use(
  internalRoutes,
  aiRoutes,
  greenRoutes, // before staffRoutes, so /staff/green is not read as an order id
  greenPlusRoutes, // /green/…, /staff/green/…, /staff/:id/green-check; likewise
  shipmentRoutes, // likewise /staff/shipments
  invoiceRoutes, // and /staff/invoices
  disputeRoutes, // and /staff/disputes
  reconRoutes, // and /staff/recon
  legalRoutes, // /staff/legal/… and /legal/…, before /staff/:id and /:id
  giftoxRoutes, // /giftox/…, /gift/:token, /staff/giftox/…, likewise
  passRoutes, // /passes, /pass/…, /staff/passes, before /staff/:id and /:id
  referralRoutes, // /referral/me, before /:id
  publicRoutes,
  partnerRoutes,
  oneRoutes, // /staff/one/…, before /staff/:id
  couponRoutes,
  numbersRoutes, // /staff/numbers, also for auditors, who are not in ACCESS.orders
  staffRoutes,
  fileRoutes,
  paymentRoutes,
  customerRoutes,
);

start(finish(app), {name: 'orders', port: config.port, mongoUri: config.mongoUri});
startShipmentTracker(); // Blue Dart parcels: where each one is, every hour
startInvoiceSweep(); // invoices for paid orders that have none yet
startNoticeJobs(); // reminders, warnings and the morning summary
startRollups(); // Admin → Numbers, customers, once a day
startDisputeJobs(); // Razorpay disputes due in two days
startRecon(); // yesterday's Razorpay payments against our orders and top-ups
