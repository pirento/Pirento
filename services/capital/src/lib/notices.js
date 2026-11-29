// Every notice Pirento Capital sends, worded once: entries and loans to approve, bills ready, due, paid and unpaid,
// shops paid, and the team's queue. None of these ever fails the caller.
import {notify, notifyStaff} from '@pirento/shared/server';
import {env} from '@pirento/shared/server';
import {rupees} from './money.js';

const dashboardUrl = () => `${env('SITE_URL', 'http://localhost:5173')}/capital/business/dashboard`;

const brand = 'Pirento Capital';
const day = (d) => new Date(d).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata'});
const billLabel = (b) => (b.kind === 'p2p' ? `P2P bill #${b.no}` : `Bill #${b.no}`);

export const entryToApprove = (entry, shopName) =>
  notify(entry.customerId, {
    event: 'capital.entry',
    brand,
    label: shopName,
    big: `${rupees(entry.amount)} to approve`,
    note: `${entry.note ? `${entry.note}. ` : ''}Approve it with your Bharat ID (PIN and date of birth, or Aadhaar OTP for big amounts), or decline it if it is not yours.`,
    // The WhatsApp message and the email open this one entry; the approval itself is made on Pirento's page.
    link: `/capital/dashboard/approvals#entry-${entry._id}`,
  });

export const billReady = (bill) =>
  notify(bill.customerId, {
    event: 'capital.bill',
    brand,
    label: billLabel(bill),
    big: `${rupees(bill.total)} due ${day(bill.dueAt)}`,
    note: 'Check and sign it. On the due date it is cut from your wallet, or from your bank if the wallet is short.',
    link: '/capital/dashboard/bills',
    once: `capital-bill-ready-${bill._id}`,
  });

export const billDueSoon = (bill) =>
  notify(bill.customerId, {
    event: 'capital.bill',
    brand,
    label: billLabel(bill),
    big: `${rupees(bill.total)} due tomorrow`,
    note: 'Keep the amount in your wallet or bank so it is paid on time and your credit grows.',
    link: '/capital/dashboard/bills',
    once: `capital-bill-soon-${bill._id}`,
  });

export const billPaid = (bill) =>
  notify(bill.customerId, {
    event: 'capital.bill',
    brand,
    label: billLabel(bill),
    big: `${rupees(bill.total)} paid`,
    note: bill.defaultedAt
      ? 'Paid after the default. Pirento Capital is open to you again.'
      : 'Paid on time. Thank you.',
    link: '/capital/dashboard/bills',
    once: `capital-bill-paid-${bill._id}`,
  });

export const billFailed = (bill, why) =>
  notify(bill.customerId, {
    event: 'capital.bill',
    brand,
    label: billLabel(bill),
    big: `${rupees(bill.total)} not paid`,
    note: `${why} Add money to your wallet; we try again tomorrow. Left unpaid it becomes a default.`,
    link: '/capital/dashboard/bills',
    once: `capital-bill-failed-${bill._id}-${bill.tries}`,
  });

export const defaulted = (bill) =>
  notify(bill.customerId, {
    event: 'capital.default',
    brand,
    label: billLabel(bill),
    big: `${rupees(bill.total)} unpaid`,
    note: 'This bill is now a default. Pirento Capital is closed to you and your credit profile shows it until you pay. Pay it from Capital → Bills.',
    link: '/capital/dashboard/bills',
    once: `capital-default-${bill._id}`,
  });

export const payeePaid = (bill, net) =>
  notify(bill.payeeId, {
    event: bill.kind === 'p2p' ? 'capital.p2p' : 'capital.merchant',
    brand,
    label: billLabel(bill),
    big: `${rupees(net)} to your wallet`,
    note: `${rupees(bill.total)} collected${bill.fee ? `, Pirento's fee ${rupees(bill.fee)}` : ''}.`,
    link: bill.kind === 'p2p' ? '/capital/dashboard/p2p' : '/capital/business/dashboard/settlements',
    once: `capital-payee-${bill._id}`,
  });

export const payeeDefault = (bill) =>
  notify(bill.payeeId, {
    event: bill.kind === 'p2p' ? 'capital.p2p' : 'capital.merchant',
    brand,
    label: billLabel(bill),
    big: 'Unpaid by the customer',
    note: `${rupees(bill.total)} was not paid. Capital is closed to them and their profile shows the default. You are paid as soon as they pay.`,
    link: bill.kind === 'p2p' ? '/capital/dashboard/p2p' : '/capital/business/dashboard/settlements',
    once: `capital-payee-default-${bill._id}`,
  });

export const merchantDecided = (m) =>
  notify(m.userId, {
    event: 'capital.merchant',
    brand,
    label: m.legalName || m.shopName,
    big: {approved: 'Business approved', rejected: 'Not approved', paused: 'Business paused'}[m.status],
    note:
      m.status === 'approved'
        ? 'You can now find customers, verify them with an OTP and add udhar in Pirento Capital for Business.'
        : `Our team says: ${m.reason || 'no reason given'}.`,
    link: '/capital/business/dashboard',
  });

export const loanOffered = (loan) =>
  notify(loan.borrowerId, {
    event: 'capital.p2p',
    brand,
    label: `P2P #${loan.no}`,
    big: `${rupees(loan.amount)} offered`,
    note: `To repay by ${day(loan.dueAt)}, no interest. Accept it with your Bharat ID.`,
    link: `/capital/dashboard/approvals#p2p-${loan._id}`,
  });

export const loanDecided = (loan) =>
  notify(loan.lenderId, {
    event: 'capital.p2p',
    brand,
    label: `P2P #${loan.no}`,
    big: loan.status === 'active' ? 'Accepted' : 'Declined',
    note:
      loan.status === 'active'
        ? `${rupees(loan.amount)} went from your wallet. It is repaid to you on ${day(loan.dueAt)}.`
        : 'Nothing moved.',
    link: '/capital/dashboard/p2p',
  });

export const toTeam = (big, note, key) =>
  notifyStaff('capital', {
    event: 'staff.capital',
    label: 'Pirento Capital',
    big,
    note,
    link: '/admin/capital',
    ...(key && {key}),
  });

export const agreementSigned = (a) =>
  notify(a.userId, {
    event: 'capital.agreement',
    brand,
    label: `Agreement #${a.no}`,
    big: `Signed · limit ${rupees(a.limit)}`,
    note: `In force until ${day(a.endsAt)}. Shops and people can now give you udhar up to your limit.`,
    link: '/capital/dashboard/agreement',
    once: `capital-agr-signed-${a._id}`,
  });

export const agreementEnding = (a, ended) =>
  notify(a.userId, {
    event: 'capital.agreement',
    brand,
    label: `Agreement #${a.no}`,
    big: ended ? 'Ended' : `Ends ${day(a.endsAt)}`,
    note: ended
      ? 'Your credit agreement has ended. Sign the new one to take udhar again; bills already made are still collected.'
      : 'Sign the new one now so your udhar keeps running.',
    link: '/capital/dashboard/agreement',
    once: `capital-agr-${ended ? 'ended' : 'renew'}-${a._id}`,
  });

export const insuranceBought = (p) =>
  notify(p.userId, {
    event: 'capital.insurance',
    brand,
    label: `Policy ${p.policyNo}`,
    big: `${rupees(p.cover)} cover`,
    note: `Active until ${day(p.expiresOn)}. Premium ${rupees(p.premium)} paid from your wallet.`,
    link: '/capital/dashboard/insurance',
    once: `capital-ins-${p._id}`,
  });

export const insuranceFailed = (p) =>
  notify(p.userId, {
    event: 'capital.insurance',
    brand,
    label: 'Credit insurance',
    big: 'Not issued',
    note: `The insurer did not issue it: ${p.reason}. Your premium of ${rupees(p.premium)} is back in your wallet.`,
    link: '/capital/dashboard/insurance',
    once: `capital-ins-failed-${p._id}`,
  });

/**
 * The email a business keeps: its dashboard link, how to sign in and the details it joined with. Sent when its
 * request is approved (next: the live review) and when it goes live.
 */
export const businessAccess = (m, stage) =>
  notify(m.userId, {
    event: 'capital.business-access',
    brand: 'Pirento Capital for Business',
    label: m.legalName || m.shopName,
    big: stage === 'live' ? 'Your business is live' : 'Request approved',
    note: [
      stage === 'live'
        ? 'You can now find customers, verify them with an OTP, give udhar and start Bharat IDs at your shop.'
        : 'Next: sign in, add your own issued Bharat ID and check your details for the live review.',
      `Business dashboard: ${dashboardUrl()}`,
      `Sign in with ${m.email}: a code comes to this email (or use your Pirento password).`,
      `Business: ${m.legalName} (${m.shopName}), ${m.businessType}`,
      `GSTIN ${m.gstin} · PAN ${m.pan}${m.udyam ? ` · ${m.udyam}` : ''}`,
      `Address: ${m.address.slice(0, 120)}, ${m.city}, ${m.state} ${m.pincode}`,
      `Contact: ${m.contactName}, +91 ${m.phone}`,
    ]
      .join('\n')
      .slice(0, 600), // the notice centre's limit
    link: '/capital/business/dashboard',
    once: `capital-access-${m._id}-${stage}`,
  });

/** A business reminds its customer of an unpaid bill (once a day at most). */
export const billReminder = (bill, shopName) =>
  notify(bill.customerId, {
    event: 'capital.bill',
    brand,
    label: `${shopName} · ${billLabel(bill)}`,
    big: `${rupees(bill.total)} ${bill.status === 'defaulted' ? 'unpaid' : `due ${day(bill.dueAt)}`}`,
    note: `${shopName} reminds you of this bill. Pay it from Capital → Bills, from your wallet or by UPI.`,
    link: '/capital/dashboard/bills',
    once: `capital-remind-${bill._id}-${new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)}`,
  });
