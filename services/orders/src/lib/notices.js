// Every notice the orders service sends, worded once: to the customer about their order, payment, refund, parcel
// and planting; to Pirento One partners; and to the team about work waiting for them. Call sites name what
// happened; the words and links live here. None of these ever fails the caller (see @pirento/shared/server).
import {GIFTOX, SALE_HOLD_DAYS, getProduct, oneLine} from '@pirento/shared';
import {callService, clearStaffNotices, indiaDay, notify, notifyStaff} from '@pirento/shared/server';
import {config} from '../config.js';

const rupees = (paise) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
const brandOf = (order) => getProduct(order.product)?.name ?? 'Pirento';
const customerLink = (order) => `/${order.product}/dashboard/orders/${order._id}`;
const staffLink = (order) => `/orders/${order._id}`;
const label = (order) => `Order #${order.orderNo}`;

const toCustomer = (order, event, big, note, extra = {}) =>
  notify(order.userId, {
    event,
    brand: brandOf(order),
    label: label(order),
    big,
    note,
    link: customerLink(order),
    ...extra,
  });

// ── The customer ──

/** The order moved (in progress, completed, cancelled, booked for them, a delivery record). */
export const orderUpdate = (order, big, note) => toCustomer(order, 'order.update', big, note);

export const orderPaid = (order, invoice) =>
  toCustomer(
    order,
    'order.paid',
    `Paid · ${rupees(order.amount)}`,
    `${order.serviceName}.${invoice ? ` Invoice ${invoice.invoiceNo}.` : ''}`,
    {
      link: `/${order.product}/dashboard/receipts/${order._id}`,
    },
  );

export const teamWrote = (order, text) =>
  toCustomer(
    order,
    'order.message',
    'New message',
    `The team wrote about ${order.serviceName}: "${text.slice(0, 300)}"`,
  );

export const teamSharedFile = (order, name) =>
  toCustomer(order, 'order.message', 'New document', `The team added "${name}" to ${order.serviceName}.`);

/** The service still needs the customer's answers: a reminder on day 1 and day 3, each sent once. */
export const detailsWaiting = (order, day) =>
  toCustomer(order, 'order.waiting', 'Waiting on you', `${order.serviceName} needs a few answers from you to start.`, {
    once: `order-waiting-${order._id}-${day}`,
  });

export const refunded = (order, card, creditNote) =>
  toCustomer(
    order,
    'order.refund',
    `Refunded · ${rupees(order.amount)}`,
    `${card ? 'To your card or UPI; banks take 5 to 7 working days.' : 'To your Pirento wallet.'}${creditNote ? ` Credit note ${creditNote}.` : ''}`,
  );

/** A refund did not go: the customer hears it is being retried, finance gets it to send again. */
export function refundFailed(order, reason) {
  toCustomer(
    order,
    'order.refund',
    'Refund delayed',
    'Your refund did not go through yet. Our team is sending it again.',
  );
  moneyFailed(label(order), 'Refund failed', `${reason}. Retry it from the order.`, staffLink(order));
}

export const treesPlanted = (order, certificate) =>
  toCustomer(
    order,
    'green.certificate',
    `${order.quantity ?? 1} tree${(order.quantity ?? 1) === 1 ? '' : 's'} planted`,
    `Certificate ${certificate}. Print it or save it as a PDF.`,
    {link: `/green/dashboard/certificates/${order._id}`},
  );

// ── Pirento One partners ──

export const referralCame = (partner, order) =>
  notify(partner.userId, {
    event: 'partner.referral',
    brand: 'Pirento One',
    label: label(order),
    big: 'New referral',
    note: `${order.serviceName}, paid through your link. Your share comes when it is complete.`,
    link: '/one/dashboard',
  });

export const commissionPaid = (order, c) =>
  notify(c.userId, {
    event: 'commission.paid',
    brand: 'Pirento One',
    label: label(order),
    big: `${rupees(c.amount - (c.tds ?? 0))} commission`,
    note: 'An order placed through your link is complete. Your commission is in your wallet.',
    link: '/one/dashboard',
  });

/** A friend's first order with this person's invite code is done: their own one-time code. */
export const referralReward = (userId, c) =>
  notify(userId, {
    event: 'referral.reward',
    brand: 'Pirento',
    label: `Code ${c.code}`,
    big: `₹${c.value} off your next order`,
    note: `A friend's first order is done. Use it on an order of ₹${c.minAmount} or more by ${c.expiresAt.toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata'})}.`,
    link: '/subscriptions#invite',
  });

// Wallet sales (plans, places, credits) by a member's client: held a few days, then paid.
export const saleCommissionHeld = (row) =>
  notify(row.userId, {
    event: 'partner.sale',
    brand: 'Pirento One',
    label: oneLine(row.key)?.name ?? 'A sale',
    big: `${rupees(row.amount)} on its way`,
    note: `Your client bought it. Your commission reaches your wallet after ${SALE_HOLD_DAYS} days if it is not refunded.`,
    link: '/one/dashboard/earnings',
  });

export const saleCommissionPaid = (row) =>
  notify(row.userId, {
    event: 'commission.paid',
    brand: 'Pirento One',
    label: oneLine(row.key)?.name ?? 'A sale',
    big: `${rupees(row.amount - (row.tds ?? 0))} commission`,
    note: 'Your commission on a client’s purchase is in your wallet.',
    link: '/one/dashboard/earnings',
  });

// A member booked a service for their client: the client pays it from their own account.
export const bookedByMember = (order) =>
  orderUpdate(
    order,
    'Ready to pay',
    `${order.serviceName} was booked for you by your Pirento One member. Pay for it from your dashboard to get started.`,
  );

export const partnerPlanEnding = (partner) =>
  notify(partner.userId, {
    event: 'partner.expiring',
    brand: 'Pirento One',
    label: `${partner.plan.name} partner plan`,
    big: 'Ends in 7 days',
    note: `Buy it again to keep ${partner.plan.commissionPct}% on referred orders.`,
    link: '/one/dashboard/plans',
    once: `partner-expiring-${partner.userId}-${new Date(partner.plan.until).toISOString().slice(0, 10)}`,
  });

export const memberRemoved = (partner) =>
  notify(partner.userId, {
    event: 'partner.membership',
    brand: 'Pirento One',
    label: `Member ${partner.code}`,
    big: 'Taken off Pirento One',
    note: `${partner.removed.reason} Your links and certificate stop working; write to support if this is a mistake.`,
    link: '/one/dashboard',
  });

export const memberRestored = (partner) =>
  notify(partner.userId, {
    event: 'partner.membership',
    brand: 'Pirento One',
    label: `Member ${partner.code}`,
    big: 'Back on Pirento One',
    note: 'Your links, bookings and certificate work again.',
    link: '/one/dashboard',
  });

// ── Parcels (Giftox, and parcels the team books by hand) ──

const parcelRow = (s, big, note) => ({
  brand: s.orderNo ? (getProduct(s.product)?.name ?? 'Pirento') : 'Pirento',
  label: s.orderNo ? `Order #${s.orderNo}` : 'Your parcel',
  big,
  note: note ?? `Blue Dart waybill ${s.awb}${s.said ? `: ${s.said}` : ''}.`,
  link: s.orderId && s.product ? `/${s.product}/dashboard/orders/${s.orderId}` : '',
});

/** A parcel's news for the person: booked and on its way, delivered, or a delivery that went wrong. */
export function parcelNews(s, status, big) {
  if (!s.userId) return;
  // A parcel to one of many recipients: the buyer follows them on the order and hears only of problems.
  if (s.recipientId && !['failed', 'returned'].includes(status)) return;
  if (status === 'delivered') {
    return notify(s.userId, {
      event: 'shipment.delivered',
      ...parcelRow(s, 'Delivered', 'Tell us how it went from your order.'),
    });
  }
  if (status === 'failed' || status === 'returned') {
    notify(s.userId, {event: 'shipment.problem', ...parcelRow(s, big)});
    return parcelProblem(s, big);
  }
  return notify(s.userId, {event: 'shipment.update', ...parcelRow(s, big)});
}

// ── The team ──

/** A paid order nobody has taken: in the bells of operations staff who work its product, until someone takes it. */
export const newOrder = (order) =>
  notifyStaff('orders', {
    event: 'staff.order-new',
    label: label(order),
    big: 'New order',
    note: `${order.serviceName} · ${rupees(order.amount)}.`,
    link: staffLink(order),
    product: order.product,
    key: `order-${order._id}`,
  });

/** Past its due date: the staffer on it hears, or every orders staffer while nobody has taken it. Told once. */
export function orderOverdue(order) {
  const msg = {
    event: 'staff.order-overdue',
    brand: 'Pirento admin',
    label: label(order),
    big: 'Past its due date',
    note: `${order.serviceName} was due ${order.dueAt.toLocaleDateString('en-IN', {day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata'})}.`,
    link: staffLink(order),
  };
  return order.assignee?.id
    ? notify(order.assignee.id, msg)
    : notifyStaff('orders', {...msg, product: order.product, once: `order-overdue-${order._id}`});
}

export const orderTaken = (order) => clearStaffNotices(`order-${order._id}`);

export const orderAssigned = (order, assignee, by) =>
  notify(assignee.id, {
    event: 'staff.assigned',
    brand: 'Pirento admin',
    label: label(order),
    big: 'Assigned to you',
    note: `${order.serviceName}, from ${by}.`,
    link: staffLink(order),
  });

/** The customer wrote, answered the questions or added a document: the staffer working it hears. */
export function customerAnswered(order, what) {
  if (!order.assignee?.id) return;
  notify(order.assignee.id, {
    event: 'staff.reply',
    brand: 'Pirento admin',
    label: label(order),
    big: 'Customer replied',
    note: `${what} on ${order.serviceName}.`,
    link: staffLink(order),
  });
}

const shipLink = () => '/admin/shipments';

export const parcelNeedsLook = (s) =>
  notifyStaff('shipping', {
    event: s.review.some((r) => r.startsWith('E-way')) ? 'staff.ewaybill' : 'staff.ship-review',
    label: s.orderNo ? `Order #${s.orderNo}` : `Parcel ${s.shipmentNo}`,
    big: s.review.some((r) => r.startsWith('E-way')) ? 'E-way bill needed' : 'Needs a look',
    note: s.review.join('; ').slice(0, 500),
    link: shipLink(s),
    key: `parcel-${s._id}`,
  });

export const parcelBooked = (s) => clearStaffNotices(`parcel-${s._id}`);

const parcelProblem = (s, big) =>
  notifyStaff('shipping', {
    event: 'staff.ship-problem',
    label: `Waybill ${s.awb}`,
    big,
    note: `${s.orderNo ? `Order #${s.orderNo}. ` : ''}${s.said ?? ''}`.trim(),
    link: shipLink(s),
  });

/** Money that did not move (a refund, a commission credit): finance sends it again. */
export const moneyFailed = (what, big, note, link) =>
  notifyStaff('payments', {event: 'staff.money-failed', label: what, big, note, link});

/** Invoices went out plain this week because GST details are missing: finance hears once a week. */
export const invoicesPlain = (count, week) =>
  notifyStaff('payments', {
    event: 'staff.invoice-setup',
    label: 'Invoices',
    big: `${count} plain invoice${count === 1 ? '' : 's'} this week`,
    note: 'Set the registered address and each product’s SAC/HSN code and GST rate in admin → Invoices → Settings.',
    link: '/admin/invoices',
    once: `invoice-setup-${week}`,
  });

/** The superadmins' morning summary of yesterday. */
export const morningDigest = (day, d) =>
  notifyStaff('audit', {
    event: 'staff.digest',
    label: `Yesterday, ${day}`,
    big: `${rupees(d.sales)} · ${d.orders} order${d.orders === 1 ? '' : 's'}`,
    note: `${d.tickets ?? '?'} tickets open, ${d.unassigned} orders not taken, ${d.refunds} refunds waiting, ${d.parcels} parcels need a look.`,
    link: '/admin',
    once: `digest-${day}`,
  });

/** Finance's morning report: yesterday's invoices, their GST, credit notes and refunds still to send. */
export const financeDaily = (day, f) =>
  notifyStaff('payments', {
    event: 'staff.finance-daily',
    label: `Invoiced ${day}`,
    big: `${rupees(f.total)} · ${f.invoices} invoice${f.invoices === 1 ? '' : 's'}`,
    note: `GST ${rupees(f.tax)}. ${f.credits} credit note${f.credits === 1 ? '' : 's'}, ${rupees(f.credited)}. ${f.refunds} refund${f.refunds === 1 ? '' : 's'} waiting.`,
    link: '/admin/numbers',
    once: `finance-${day}`,
  });

// ── Pirento Legal's desk ──

const when = (at) =>
  new Date(at).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'});

/** A quote was sent (the first part to pay) or its next part opened. */
export const quoteReady = (order, total) =>
  toCustomer(
    order,
    'legal.quote',
    total ? `Quote ready · ${rupees(total)}` : `Next part open · ${rupees(order.amount)}`,
    `Part ${order.quote.part} of ${order.quote.of}: ${order.quote.title}. Pay for it from your dashboard.`,
  );

export const consultBooked = (order) =>
  toCustomer(order, 'legal.consult', 'Call booked', `${order.serviceName} on ${when(order.consult.at)}.`);

/** 24 hours and 1 hour before the call, each sent once. */
export const consultSoon = (order, hours) =>
  toCustomer(
    order,
    'legal.consult',
    hours === 1 ? 'Call in 1 hour' : 'Call tomorrow',
    `${order.serviceName} on ${when(order.consult.at)}. Join from your order.`,
    {once: `consult-${order._id}-${+order.consult.at}-${hours}`},
  );

export const hearingSoon = (c, days) =>
  notify(c.userId, {
    event: 'legal.hearing',
    brand: 'Pirento Legal',
    label: c.title,
    big: `Hearing in ${days} day${days === 1 ? '' : 's'}`,
    note: `${c.court || 'Court'} on ${when(c.nextHearing)}${c.cnr ? ` · CNR ${c.cnr}` : ''}.`,
    link: '/legal/dashboard/cases',
    once: `hearing-${c._id}-${+c.nextHearing}-${days}`,
  });

export const renewalSoon = (order, days) =>
  toCustomer(
    order,
    'legal.renewal',
    `Renews in ${days} days`,
    `${order.serviceName} is due again on ${when(order.renewsAt).split(',')[0]}. Order it again from its page.`,
    {link: `/legal/services/${order.serviceSlug}`, once: `renew-${order._id}-${+order.renewsAt}-${days}`},
  );

export const diyNews = (doc, big, note) =>
  notify(doc.userId, {
    event: 'legal.diy',
    brand: 'Pirento Legal',
    label: `Document #${doc.no}`,
    big,
    note,
    link: '/legal/dashboard/make',
  });

// ── Giftox ──

const fromOf = (order) => order.intake?.fromName || 'Someone';

/** Asks a recipient for their address (they may have no account): SMS, and email when the buyer gave one. */
export const addressAsked = (order, r, link) =>
  callService(config.authUrl, '/internal/notify-to', {
    phone: `+91${r.mobile}`,
    ...(r.email && {email: r.email}),
    event: 'giftox.address',
    brand: 'Giftox',
    label: 'A gift for you',
    big: `From ${fromOf(order)}`.slice(0, 80),
    note: `Tell us where to deliver it. The link works for ${GIFTOX.linkDays} days.`,
    link,
  }).catch((err) => console.error('gift address sms', order.orderNo, err.message));

/** Tells a recipient their gift is on its way, never what it cost (the buyer chose this at checkout). */
export const giftIncoming = (order, mobile, awb) =>
  callService(config.authUrl, '/internal/notify-to', {
    phone: `+91${mobile}`,
    event: 'giftox.incoming',
    brand: 'Giftox',
    label: 'A gift for you',
    big: 'On its way',
    note: `From ${fromOf(order)}. Blue Dart waybill ${awb}.`.slice(0, 300),
  }).catch((err) => console.error('gift incoming sms', order.orderNo, err.message));

export const mockupReady = (order) =>
  toCustomer(order, 'giftox.mockup', 'Mockup ready', 'See how your logo looks and approve it. Packing starts then.');

/** A branded box needs the team: the logo arrived, or the customer asked for changes. */
export const brandingNeedsTeam = (order, big, note) =>
  notifyStaff('giftox', {
    event: 'staff.giftox-branding',
    label: label(order),
    big,
    note,
    link: staffLink(order),
    product: 'giftox',
    key: `branding-${order._id}`,
  });

export const brandingTaken = (order) => clearStaffNotices(`branding-${order._id}`);

/** A box or item at or under its warning level, or sold out: once a day each. */
export const stockLow = (key, name, left) =>
  notifyStaff('giftox', {
    event: 'staff.giftox-stock',
    label: name,
    big: left > 0 ? `${left} left` : 'Sold out',
    note: left > 0 ? 'Reorder from the vendor (admin → Giftox).' : 'It cannot be bought until stock is added.',
    link: '/admin/giftox',
    product: 'giftox',
    once: `gift-stock-${key}-${left > 0 ? 'low' : 'out'}-${indiaDay()}`,
  });

export const giftDateSoon = (rem, on) =>
  notify(rem.userId, {
    event: 'giftox.reminder',
    brand: 'Giftox',
    label: rem.title,
    big: `In ${GIFTOX.remindBefore} days`,
    note: `${rem.title} is on ${new Date(`${on}T00:00:00Z`).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', timeZone: 'UTC'})}. Send a gift box in time.`,
    link: '/giftox/dashboard/services',
    once: `gift-date-${rem._id}-${on}`,
  });

// ── Pirento Green, beyond the planting ──

const trees = (n) => `${n} tree${n === 1 ? '' : 's'}`;
const driveOf = (order) => order.serviceName.replace(/^Sponsor trees · /, '');

export const greenChecked = (order, check) =>
  toCustomer(
    order,
    'green.check',
    `${check.alive} of ${order.quantity} alive`,
    `Checked ${check.months} months after planting${check.fileId ? '; the photo is on your order' : ''}.`,
  );

export const greenAnniversary = (order, years) =>
  toCustomer(
    order,
    'green.anniversary',
    `${years} year${years === 1 ? '' : 's'} in the ground`,
    `${trees(order.quantity)} · ${driveOf(order)}.`,
    {link: '/green/dashboard/trees', once: `green-anniv-${order._id}-${years}`},
  );

/** The person someone planted trees for gets their page's link by SMS (never the price). */
export const greenGiftSent = (order, mobile, link) =>
  callService(config.authUrl, '/internal/notify-to', {
    phone: `+91${mobile}`,
    event: 'green.gift',
    brand: 'Pirento Green',
    label: 'Trees for you',
    big: `From ${order.intake?.giftFrom || 'a friend'}`.slice(0, 80),
    note: `${trees(order.quantity)} planted for you on the ${driveOf(order)}.`.slice(0, 300),
    link,
  }).catch((err) => console.error('green gift sms', order.orderNo, err.message));

const toPlanOwner = (plan, big, note, extra = {}) =>
  notify(plan.userId, {
    event: 'green.plan',
    brand: 'Pirento Green',
    label: 'Monthly trees',
    big,
    note,
    link: '/green/dashboard/monthly',
    ...extra,
  });

export const planPaid = (plan, order) =>
  toPlanOwner(
    plan,
    `${trees(order.quantity)} paid`,
    `${rupees(order.amount)} from your wallet · order #${order.orderNo}.`,
  );

export const planFailed = (plan, reason, stopped) =>
  toPlanOwner(
    plan,
    stopped ? 'Monthly trees stopped' : 'Monthly trees not paid',
    `${reason}.${stopped ? ' Add money and start the plan again.' : ' We try again tomorrow.'}`.slice(0, 300),
    {once: `green-plan-fail-${plan._id}-${indiaDay()}`},
  );

export const eventSoon = (seat, event, when) =>
  notify(seat.userId, {
    event: 'green.event',
    brand: 'Pirento Green',
    label: event.title.slice(0, 60),
    big: when,
    note: `${event.place}.${event.notes ? ` ${event.notes}` : ''}`.slice(0, 300),
    link: '/green/dashboard/events',
    once: `green-event-${event._id}-${seat.userId}`,
  });

export const eventCancelled = (seat, event) =>
  notify(seat.userId, {
    event: 'green.event',
    brand: 'Pirento Green',
    label: event.title.slice(0, 60),
    big: 'Cancelled',
    note: 'The team cancelled this planting day. We are sorry; watch Events for the next one.',
    link: '/green/dashboard/events',
    once: `green-event-off-${event._id}-${seat.userId}`,
  });

/** The team hears once a day how many plantings are due a survival check. */
export const checksDueToTeam = (count) =>
  notifyStaff('orders', {
    event: 'staff.green-checks',
    label: 'Pirento Green',
    big: `${count} check${count === 1 ? '' : 's'} due`,
    note: 'Visit the sites, count the trees alive and add a photo to each order.',
    link: '/admin/green',
    product: 'green',
    once: `green-checks-${indiaDay()}`,
  });
