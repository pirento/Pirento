// Every notification Pirento sends, in one list: which product it belongs to, who gets it (a customer, a business,
// or the team: `staff` with the admin `area` whose roles receive it), which channels carry it by default (admin →
// Notifications can change them), whether a person may switch it off, and how it reads on each channel. Services
// only say what happened (`notify(userId, …)` or `notifyStaff(area, …)` from @pirento/shared/server, worded in each
// service's lib/notices.js); the words for email, SMS, WhatsApp and the dashboard bell are made here, once.

export const NOTICE_CHANNELS = ['dashboard', 'email', 'sms', 'whatsapp'];
export const CHANNEL_NAMES = {dashboard: 'Dashboard', email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp'};

const all = {dashboard: true, email: true, sms: true, whatsapp: true};
const usual = {dashboard: true, email: true, sms: false, whatsapp: true};
const quiet = {dashboard: true, email: true, sms: false, whatsapp: false};

const bell = {dashboard: true, email: false, sms: false, whatsapp: false};
const alert = {dashboard: true, email: true, sms: true, whatsapp: false};
const chat = {dashboard: true, email: false, sms: false, whatsapp: true};

/**
 * `business`: goes to a business's owner (Bharat ID for Business, Intern companies). `important`: about money,
 * identity or safety; a person cannot switch its email or SMS off (WhatsApp always needs their opt-in), and it is
 * sent at night too. `staff`: goes to the team, not customers; with `area` (a key of ACCESS)
 * it goes to every staffer whose role works that area. The team gets the bell and email only, unless the event is
 * `critical`. `system`: sent on fixed channels by the flow itself (see below). `sample` fills the previews in admin.
 */
export const NOTICE_EVENTS = [
  {
    id: 'order.update',
    product: 'orders',
    title: 'Order status',
    channels: usual,
    sample: {
      brand: 'Pirento Legal',
      label: 'Order #100231',
      big: 'In progress',
      note: 'GST registration: filing today.',
    },
  },
  {
    id: 'shipment.update',
    product: 'giftox',
    title: 'Parcel on its way',
    channels: all,
    sample: {brand: 'Giftox', label: 'Order #100245', big: 'On its way', note: 'Blue Dart waybill 70000000001.'},
  },
  {
    id: 'order.paid',
    product: 'orders',
    title: 'Payment received, with the invoice',
    channels: usual,
    sample: {brand: 'Pirento Legal', label: 'Order #100231', big: 'Paid · ₹999', note: 'Invoice PIR/26-27/00012.'},
  },
  {
    id: 'ticket.opened',
    product: 'support',
    title: 'Support ticket opened',
    channels: usual,
    sample: {brand: 'Pirento', label: 'Ticket #10000041', big: 'We have your request', note: '"Where is my GST?"'},
  },
  {
    id: 'ticket.reply',
    product: 'support',
    title: 'Reply to a support ticket',
    channels: usual,
    sample: {
      brand: 'Pirento',
      label: 'Ticket #10000041',
      big: 'New reply',
      note: 'The team answered "Where is my GST?".',
    },
  },
  {
    id: 'withdrawal.update',
    product: 'wallet',
    title: 'Withdrawal sent or returned',
    channels: all,
    important: true,
    sample: {brand: 'Pirento', label: 'Withdrawal', big: 'Sent', note: 'We sent ₹2,000 to you@upi. UTR 4012345678.'},
  },
  {
    id: 'commission.paid',
    product: 'one',
    title: 'Partner commission paid',
    channels: usual,
    sample: {brand: 'Pirento One', label: 'Order #100250', big: '₹150 commission', note: 'It is in your wallet.'},
  },
  {
    id: 'bharat-id.decision',
    product: 'bharat-id',
    title: 'Bharat ID approved or sent back',
    channels: all,
    important: true,
    sample: {
      brand: 'Bharat ID',
      label: 'Your application',
      big: 'BID 2026 0000 0012',
      note: 'Your Bharat ID is issued.',
    },
  },
  {
    id: 'bharat-id.status',
    product: 'bharat-id',
    title: 'Bharat ID suspended or restored',
    channels: all,
    important: true,
    sample: {
      brand: 'Bharat ID',
      label: 'Your Bharat ID works again',
      big: 'BID 2026 0000 0012',
      note: 'It is restored.',
    },
  },
  {
    id: 'bharat-id.change',
    product: 'bharat-id',
    title: 'Change to a Bharat ID',
    channels: usual,
    sample: {
      brand: 'Bharat ID',
      label: 'Change to address',
      big: 'Updated',
      note: 'Your Bharat ID shows the new address.',
    },
  },
  {
    id: 'bharat-id.sharing',
    product: 'bharat-id',
    title: 'A business asks to see your details',
    channels: all,
    important: true,
    sample: {brand: 'Bharat ID', label: 'Sharing request', big: 'Acme Bank', note: 'Acme Bank asks to see your name.'},
  },
  {
    id: 'business.request',
    product: 'bharat-id',
    title: 'Bharat ID for Business request',
    channels: quiet,
    business: true,
    sample: {brand: 'Bharat ID for Business', label: 'Acme Bank', big: 'Live', note: 'Your live keys work.'},
  },
  {
    id: 'ai.plan',
    product: 'ai',
    title: 'Pirento AI plan renewed or not',
    channels: usual,
    sample: {brand: 'Pirento AI', label: 'Plus plan', big: 'Renewed', note: 'Paid from your wallet.'},
  },
  {
    id: 'vault.checkin',
    product: 'vault',
    title: 'Vault check-in reminder',
    channels: all,
    important: true,
    sample: {
      brand: 'Pirento Vault',
      label: 'Are you well?',
      big: 'Reminder 1 of 3',
      note: 'Tap to tell us you are here.',
    },
  },
  {
    id: 'vault.linked',
    product: 'vault',
    title: 'Linked accounts updated',
    channels: quiet,
    sample: {
      brand: 'Pirento Vault',
      label: 'Linked accounts',
      big: '6 holdings updated',
      note: 'Fetched through Digio.',
    },
  },
  {
    id: 'vault.expiry',
    product: 'vault',
    title: 'A stored document expires soon',
    channels: usual,
    sample: {brand: 'Pirento Vault', label: 'Passport', big: 'Expires in 30 days', note: 'Renew it, then upload it.'},
  },
  {
    id: 'intern.programme',
    product: 'intern',
    title: 'Intern programme results and grades',
    channels: usual,
    sample: {
      brand: 'Pirento Intern',
      label: '6-month programme',
      big: 'Finished · 82%',
      note: 'Your certificate is ready.',
    },
  },
  {
    id: 'intern.work',
    product: 'intern',
    title: 'Paid work assigned or reviewed',
    channels: usual,
    sample: {
      brand: 'Pirento Intern',
      label: 'Logo for Green',
      big: 'New paid work for you',
      note: '₹1,500 on approval.',
    },
  },
  {
    id: 'intern.application',
    product: 'intern',
    title: 'Internship applications and tasks',
    channels: usual,
    sample: {brand: 'Pirento Intern', label: 'Your internship', big: 'A new task', note: 'Write the launch post.'},
  },
  {
    id: 'intern.opening',
    product: 'intern',
    title: 'Company openings reviewed',
    channels: quiet,
    business: true,
    sample: {
      brand: 'Pirento Intern',
      label: 'Design intern',
      big: 'Your opening is live',
      note: 'People can apply now.',
    },
  },
  // ── Customers: account and security ──
  {
    id: 'account.signin',
    product: 'pirento',
    title: 'New sign-in to your account',
    channels: quiet,
    important: true,
    sample: {brand: 'Pirento', label: 'New sign-in', big: 'Chrome on Windows', note: 'Not you? Change your password.'},
  },
  {
    id: 'account.changed',
    product: 'pirento',
    title: 'Password changed',
    channels: alert,
    important: true,
    sample: {brand: 'Pirento', label: 'Your account', big: 'Password changed', note: 'Not you? Contact support.'},
  },
  {
    id: 'account.deletion',
    product: 'pirento',
    title: 'Account deletion asked for, decided or done',
    channels: quiet,
    important: true,
    sample: {brand: 'Pirento', label: 'Delete my account', big: 'We have your request', note: 'The team decides soon.'},
  },
  // ── Customers: orders, money and parcels ──
  {
    id: 'order.waiting',
    product: 'orders',
    title: 'Details needed on an order',
    channels: usual,
    sample: {brand: 'Pirento Legal', label: 'Order #100231', big: 'Waiting on you', note: 'Answer 3 questions.'},
  },
  {
    id: 'order.message',
    product: 'orders',
    title: 'Message or document from the team',
    channels: usual,
    sample: {brand: 'Pirento Legal', label: 'Order #100231', big: 'New message', note: '"Your draft is ready."'},
  },
  {
    id: 'legal.quote',
    product: 'legal',
    title: 'A quote from the team, or its next part opened',
    channels: usual,
    sample: {
      brand: 'Pirento Legal',
      label: 'Order #100240',
      big: 'Quote ready · ₹12,000',
      note: 'Part 1 of 2: Drafting.',
    },
  },
  {
    id: 'legal.consult',
    product: 'legal',
    title: 'Consultation booked and reminders',
    channels: usual,
    sample: {brand: 'Pirento Legal', label: 'Order #100231', big: 'Call in 1 hour', note: 'Join at 4:00 pm.'},
  },
  {
    id: 'legal.hearing',
    product: 'legal',
    title: 'Court hearing reminders',
    channels: usual,
    important: true,
    sample: {brand: 'Pirento Legal', label: 'Rent dispute', big: 'Hearing in 3 days', note: 'Civil Court, Lucknow.'},
  },
  {
    id: 'legal.renewal',
    product: 'legal',
    title: 'Renewal coming up',
    channels: usual,
    sample: {brand: 'Pirento Legal', label: 'Order #100231', big: 'Renews in 30 days', note: 'Trademark renewal.'},
  },
  {
    id: 'legal.diy',
    product: 'legal',
    title: 'Your own document: signing and signed',
    channels: usual,
    sample: {brand: 'Pirento Legal', label: 'Document #12', big: 'Signed', note: 'Rent agreement, signed by both.'},
  },
  {
    id: 'order.refund',
    product: 'orders',
    title: 'Refund sent or not sent',
    channels: alert,
    important: true,
    sample: {
      brand: 'Pirento Legal',
      label: 'Order #100231',
      big: 'Refunded · ₹999',
      note: 'Credit note CN/26-27/00003.',
    },
  },
  {
    id: 'wallet.topup',
    product: 'wallet',
    title: 'Money added to the wallet',
    channels: alert,
    important: true,
    sample: {brand: 'Pirento', label: 'Wallet', big: '₹2,000 added', note: 'Balance ₹2,450.'},
  },
  {
    id: 'wallet.debit',
    product: 'wallet',
    title: 'Paid from the wallet (plans, credits, places)',
    channels: quiet,
    sample: {brand: 'Pirento', label: 'Wallet', big: '₹499 paid', note: 'Pirento AI Plus plan.'},
  },
  {
    id: 'shipment.problem',
    product: 'giftox',
    title: 'Delivery failed or parcel returning',
    channels: all,
    sample: {brand: 'Giftox', label: 'Order #100245', big: 'Delivery failed', note: 'Blue Dart will try again.'},
  },
  {
    id: 'shipment.delivered',
    product: 'giftox',
    title: 'Parcel delivered',
    channels: usual,
    sample: {brand: 'Giftox', label: 'Order #100245', big: 'Delivered', note: 'Tell us how it went.'},
  },
  // ── Customers: support ──
  {
    id: 'ticket.closed',
    product: 'support',
    title: 'Support ticket closed',
    channels: quiet,
    sample: {brand: 'Pirento', label: 'Ticket #10000041', big: 'Closed', note: 'Rate the help you got.'},
  },
  {
    id: 'ticket.callback',
    product: 'support',
    title: 'Callback time set',
    channels: {dashboard: true, email: true, sms: true, whatsapp: true},
    sample: {
      brand: 'Pirento',
      label: 'Ticket #10000041',
      big: 'We call at 4:30 pm',
      note: 'On 28 Nov, to your mobile.',
    },
  },
  // ── Customers: Bharat ID, Vault, Green, Intern, AI, Pirento One ──
  {
    id: 'bharat-id.submitted',
    product: 'bharat-id',
    title: 'Bharat ID application in review',
    channels: quiet,
    sample: {brand: 'Bharat ID', label: 'Your application', big: 'In review', note: 'We check it within 2 days.'},
  },
  {
    id: 'bharat-id.pin',
    product: 'bharat-id',
    title: 'Bharat ID PIN locked or changed',
    channels: alert,
    important: true,
    sample: {brand: 'Bharat ID', label: 'Your PIN', big: 'Locked for 15 minutes', note: '5 wrong tries in a row.'},
  },
  {
    id: 'bharat-id.checked',
    product: 'bharat-id',
    title: 'A business checked your Bharat ID',
    channels: bell,
    sample: {brand: 'Bharat ID', label: 'Acme Bank', big: 'Checked your ID', note: 'With your PIN.'},
  },
  {
    id: 'vault.opened',
    product: 'vault',
    title: 'Vault opened on a new device',
    channels: alert,
    important: true,
    sample: {brand: 'Pirento Vault', label: 'Vault opened', big: 'Safari on iPhone', note: 'Not you? Change your PIN.'},
  },
  {
    id: 'vault.consent',
    product: 'vault',
    title: 'Linked accounts permission ended',
    channels: quiet,
    sample: {
      brand: 'Pirento Vault',
      label: 'Linked accounts',
      big: 'Permission ended',
      note: 'Link again to keep it fresh.',
    },
  },
  {
    id: 'vault.nominee',
    product: 'vault',
    title: 'Vault nominee plan turned on or off',
    channels: quiet,
    important: true,
    sample: {brand: 'Pirento Vault', label: 'Nominee plan', big: 'Turned on', note: 'Chosen items go to your nominee.'},
  },
  {
    id: 'green.trade',
    product: 'green',
    title: 'Carbon credits bought or sold',
    channels: quiet,
    sample: {brand: 'Pirento Green', label: 'Carbon market', big: 'Sold 2.50 credits', note: '₹1,250 to your wallet.'},
  },
  {
    id: 'green.certificate',
    product: 'green',
    title: 'Trees planted, certificate ready',
    channels: usual,
    sample: {brand: 'Pirento Green', label: 'Order #100260', big: '5 trees planted', note: 'Certificate PG-100260.'},
  },
  {
    id: 'green.claimable',
    product: 'green',
    title: 'Credits ready to claim',
    channels: bell,
    sample: {brand: 'Pirento Green', label: 'My trees', big: '0.84 credits to claim', note: 'Claim them in My trees.'},
  },
  {
    id: 'capital.entry',
    product: 'capital',
    title: 'A shop or a person asks you to approve udhar',
    channels: usual,
    important: true,
    sample: {
      brand: 'Pirento Capital',
      label: 'Sharma Kirana',
      big: '₹1,250 to approve',
      note: 'Approve it with your Bharat ID PIN and date of birth.',
    },
  },
  {
    id: 'capital.bill',
    product: 'capital',
    title: 'Monthly bill ready, due soon, paid or unpaid',
    channels: all,
    important: true,
    sample: {
      brand: 'Pirento Capital',
      label: 'Bill #10000012',
      big: '₹8,400 due 5 Dec',
      note: 'Sign it now; it is cut from your wallet on the due date.',
    },
  },
  {
    id: 'capital.agreement',
    product: 'capital',
    title: 'Credit agreement signed, ending soon or ended',
    channels: all,
    important: true,
    sample: {
      brand: 'Pirento Capital',
      label: 'Agreement #10000003',
      big: 'Ends 12 Dec',
      note: 'Sign the new one to keep your udhar running.',
    },
  },
  {
    id: 'capital.insurance',
    product: 'capital',
    title: 'Credit insurance bought, failed or ending',
    channels: usual,
    important: true,
    sample: {
      brand: 'Pirento Capital',
      label: 'Policy CI-20931',
      big: '₹1,00,000 cover',
      note: 'Active until 29 Nov 2027.',
    },
  },
  {
    id: 'capital.default',
    product: 'capital',
    title: 'Bill unpaid: default and Bharat ID suspended',
    channels: all,
    important: true,
    sample: {
      brand: 'Pirento Capital',
      label: 'Bill #10000012',
      big: 'Unpaid',
      note: 'Pirento Capital is closed to you until you pay it.',
    },
  },
  {
    id: 'capital.business-access',
    product: 'capital',
    title: 'Business access: the dashboard link and the details',
    channels: usual,
    important: true,
    business: true,
    sample: {
      brand: 'Pirento Capital for Business',
      label: 'Gupta Traders',
      big: 'Request approved',
      note: 'Business dashboard: https://pirento.com/capital/business/dashboard · Sign in with gupta@example.com.',
    },
  },
  {
    id: 'capital.merchant',
    product: 'capital',
    title: 'Shop approved, paid or paused',
    channels: usual,
    business: true,
    sample: {
      brand: 'Pirento Capital',
      label: 'Sharma Kirana',
      big: '₹8,316 to your wallet',
      note: 'Bill #10000012 settled, fee ₹84.',
    },
  },
  {
    id: 'capital.p2p',
    product: 'capital',
    title: 'A P2P udhar offered, accepted or repaid',
    channels: usual,
    important: true,
    sample: {
      brand: 'Pirento Capital',
      label: 'P2P #10000004',
      big: '₹5,000 offered',
      note: 'Accept it with your Bharat ID.',
    },
  },
  {
    id: 'intern.exam',
    product: 'intern',
    title: 'Exam passed or not',
    channels: quiet,
    sample: {brand: 'Pirento Intern', label: 'Web basics', big: 'Passed · 82%', note: 'Your certificate is ready.'},
  },
  {
    id: 'intern.class',
    product: 'intern',
    title: 'Live class starting soon',
    channels: chat,
    sample: {brand: 'Pirento Intern', label: 'Live class', big: 'Starts in 15 minutes', note: 'React hooks, 6 pm.'},
  },
  {
    id: 'intern.due',
    product: 'intern',
    title: 'Assignment due soon',
    channels: bell,
    sample: {brand: 'Pirento Intern', label: 'Weekly task', big: 'Due tomorrow', note: 'Build a contact form.'},
  },
  {
    id: 'intern.paid',
    product: 'intern',
    title: 'Paid work paid into the wallet',
    channels: quiet,
    sample: {brand: 'Pirento Intern', label: 'Logo for Green', big: '₹1,500 paid', note: 'It is in your wallet.'},
  },
  {
    id: 'intern.ending',
    product: 'intern',
    title: 'Intern programme ends soon',
    channels: quiet,
    sample: {brand: 'Pirento Intern', label: '6-month programme', big: 'Ends in 7 days', note: 'Finish your tasks.'},
  },
  {
    id: 'ai.expiring',
    product: 'ai',
    title: 'Pirento AI plan ends soon',
    channels: quiet,
    sample: {brand: 'Pirento AI', label: 'Plus plan', big: 'Ends in 3 days', note: 'Buy it again or turn on renew.'},
  },
  {
    id: 'ai.limit',
    product: 'ai',
    title: "Today's AI answers used up",
    channels: bell,
    sample: {brand: 'Pirento AI', label: 'Today', big: 'Answers used up', note: 'More tomorrow, or get a plan.'},
  },
  {
    id: 'partner.expiring',
    product: 'one',
    title: 'Partner plan ends soon',
    channels: quiet,
    sample: {brand: 'Pirento One', label: 'Pro partner plan', big: 'Ends in 7 days', note: 'Renew to keep 12%.'},
  },
  {
    id: 'partner.referral',
    product: 'one',
    title: 'An order came through your referral',
    channels: bell,
    sample: {brand: 'Pirento One', label: 'Order #100250', big: 'New referral', note: 'GST registration.'},
  },
  // ── Businesses: Bharat ID for Business and Intern companies ──
  {
    id: 'business.credit',
    product: 'bharat-id',
    title: 'Prepaid API credit low or used up',
    channels: alert,
    important: true,
    business: true,
    sample: {brand: 'Bharat ID for Business', label: 'Acme Bank', big: 'Credit used up', note: 'Live calls stopped.'},
  },
  {
    id: 'business.key',
    product: 'bharat-id',
    title: 'API key made or revoked',
    channels: quiet,
    important: true,
    business: true,
    sample: {brand: 'Bharat ID for Business', label: 'Acme Bank', big: 'Live key made', note: 'bid_live_…4f2a.'},
  },
  {
    id: 'business.usage',
    product: 'bharat-id',
    title: 'Monthly API usage',
    channels: quiet,
    business: true,
    sample: {brand: 'Bharat ID for Business', label: 'November', big: '1,240 calls', note: '₹6,200 from credit.'},
  },
  {
    id: 'intern.applicant',
    product: 'intern',
    title: 'New application on a company opening',
    channels: quiet,
    business: true,
    sample: {brand: 'Pirento Intern', label: 'Design intern', big: 'New application', note: 'Asha V. applied.'},
  },
  // ── The team ──
  {
    id: 'staff.assigned',
    product: 'admin',
    title: 'Work assigned to a staff member',
    channels: quiet,
    staff: true,
    sample: {brand: 'Pirento admin', label: 'Ticket #10000041', big: 'Assigned to you', note: 'From boss@pirento.com.'},
  },
  {
    id: 'staff.reply',
    product: 'admin',
    title: 'A customer answered on your work',
    channels: bell,
    staff: true,
    sample: {brand: 'Pirento admin', label: 'Order #100231', big: 'Customer replied', note: '"Here is my PAN."'},
  },
  {
    id: 'staff.order-new',
    product: 'admin',
    title: 'New paid order nobody has taken',
    channels: bell,
    staff: true,
    area: 'orders',
    sample: {brand: 'Pirento admin', label: 'Order #100231', big: 'New order', note: 'GST registration · ₹999.'},
  },
  {
    id: 'staff.ticket-new',
    product: 'admin',
    title: 'New support ticket',
    channels: bell,
    staff: true,
    area: 'support',
    sample: {brand: 'Pirento admin', label: 'Ticket #10000041', big: 'New ticket', note: '"Where is my GST?"'},
  },
  {
    id: 'staff.ticket-urgent',
    product: 'admin',
    title: 'New high-priority ticket',
    channels: quiet,
    staff: true,
    area: 'support',
    sample: {brand: 'Pirento admin', label: 'Ticket #10000042', big: 'High priority', note: '"Money taken twice."'},
  },
  {
    id: 'staff.ticket-late',
    product: 'admin',
    title: 'Ticket unanswered for 24 hours',
    channels: quiet,
    staff: true,
    area: 'support',
    sample: {
      brand: 'Pirento admin',
      label: 'Ticket #10000041',
      big: 'No answer in 24 hours',
      note: 'Open since 27 Nov.',
    },
  },
  {
    id: 'staff.whatsapp',
    product: 'admin',
    title: 'WhatsApp chat handed to the team',
    channels: bell,
    staff: true,
    area: 'whatsapp',
    sample: {brand: 'Pirento admin', label: 'WhatsApp', big: 'Wants a person', note: '+91 ••••• 56861.'},
  },
  {
    id: 'staff.enquiry',
    product: 'admin',
    title: 'New enquiry from the contact form',
    channels: bell,
    staff: true,
    area: 'support',
    sample: {brand: 'Pirento admin', label: 'Enquiry', big: 'Asha Verma', note: '"Do you file trademarks?"'},
  },
  {
    id: 'staff.ship-review',
    product: 'admin',
    title: 'Parcel needs a look before booking',
    channels: bell,
    staff: true,
    area: 'shipping',
    sample: {brand: 'Pirento admin', label: 'Order #100245', big: 'Needs a look', note: 'No valid PIN code.'},
  },
  {
    id: 'staff.ship-problem',
    product: 'admin',
    title: 'Delivery failed or parcel returning',
    channels: bell,
    staff: true,
    area: 'shipping',
    sample: {brand: 'Pirento admin', label: 'Waybill 70000000001', big: 'Returning', note: 'Order #100245.'},
  },
  {
    id: 'staff.ewaybill',
    product: 'admin',
    title: 'Parcel waits for an e-way bill',
    channels: quiet,
    staff: true,
    area: 'shipping',
    sample: {brand: 'Pirento admin', label: 'Order #100245', big: 'E-way bill needed', note: '₹62,000 of goods.'},
  },
  {
    id: 'staff.withdrawal',
    product: 'admin',
    title: 'New withdrawal request',
    channels: bell,
    staff: true,
    area: 'payments',
    sample: {brand: 'Pirento admin', label: 'Withdrawal', big: '₹2,000', note: 'To asha@upi.'},
  },
  {
    id: 'staff.capital',
    product: 'admin',
    title: 'Pirento Capital: a shop to approve, insurance to check, a default',
    channels: bell,
    staff: true,
    area: 'capital',
    sample: {brand: 'Pirento admin', label: 'Pirento Capital', big: 'New shop', note: 'Sharma Kirana asks to join.'},
  },
  {
    id: 'staff.money-failed',
    product: 'admin',
    title: 'Refund, payout or credit failed',
    channels: quiet,
    staff: true,
    area: 'payments',
    sample: {brand: 'Pirento admin', label: 'Order #100231', big: 'Refund failed', note: 'Retry from the order.'},
  },
  {
    id: 'staff.invoice-setup',
    product: 'admin',
    title: 'Invoices going out without GST details',
    channels: quiet,
    staff: true,
    area: 'payments',
    sample: {
      brand: 'Pirento admin',
      label: 'Invoices',
      big: '12 plain invoices this week',
      note: 'Set SAC/HSN and GST rates.',
    },
  },
  {
    id: 'staff.identity-review',
    product: 'admin',
    title: 'Bharat ID application or change to review',
    channels: bell,
    staff: true,
    area: 'identity',
    sample: {brand: 'Pirento admin', label: 'Bharat ID', big: 'New application', note: 'Asha Verma.'},
  },
  {
    id: 'staff.business-review',
    product: 'admin',
    title: 'Bharat ID for Business request to review',
    channels: bell,
    staff: true,
    area: 'business',
    sample: {brand: 'Pirento admin', label: 'Acme Bank', big: 'Asks for live keys', note: 'Bank · Mumbai.'},
  },
  {
    id: 'staff.vault-case',
    product: 'admin',
    title: 'Vault case waiting for a call',
    channels: quiet,
    staff: true,
    area: 'vault',
    sample: {brand: 'Pirento admin', label: 'Vault case', big: 'Call the nominee', note: 'No answer to 3 reminders.'},
  },
  {
    id: 'staff.vault-release',
    product: 'admin',
    title: 'Vault ready for a release decision',
    channels: quiet,
    staff: true,
    area: 'vaultRelease',
    sample: {brand: 'Pirento admin', label: 'Vault case', big: 'Certificate checked', note: 'Decide the release.'},
  },
  {
    id: 'staff.intern-review',
    product: 'admin',
    title: 'Intern company or opening to review',
    channels: bell,
    staff: true,
    area: 'openings',
    sample: {brand: 'Pirento admin', label: 'Acme Labs', big: 'Wants to post roles', note: 'acme.example.'},
  },
  {
    id: 'staff.ai-lessons',
    product: 'admin',
    title: 'Pirento AI lessons to approve',
    channels: bell,
    staff: true,
    area: 'ai',
    sample: {brand: 'Pirento admin', label: 'Pirento AI', big: '3 lessons proposed', note: 'From this week.'},
  },
  {
    id: 'staff.deletion',
    product: 'admin',
    title: 'Account deletion to decide',
    channels: bell,
    staff: true,
    area: 'accounts',
    sample: {brand: 'Pirento admin', label: 'Delete my account', big: 'New request', note: 'as•••@example.com.'},
  },
  {
    id: 'staff.security',
    product: 'admin',
    title: 'Staff accounts and staff sign-in failures',
    channels: quiet,
    staff: true,
    area: 'audit',
    sample: {brand: 'Pirento admin', label: 'Team', big: 'New staff member', note: 'ravi.k · support.'},
  },
  {
    id: 'staff.digest',
    product: 'admin',
    title: 'Morning summary for superadmins',
    channels: {dashboard: false, email: true, sms: false, whatsapp: false},
    staff: true,
    area: 'audit',
    sample: {
      brand: 'Pirento admin',
      label: 'Yesterday',
      big: '₹48,200 · 37 orders',
      note: '12 tickets open, 1 refund waiting.',
    },
  },
  {
    id: 'system.alert',
    product: 'admin',
    title: 'A provider or channel is failing',
    channels: alert,
    staff: true,
    area: 'notices',
    critical: true,
    sample: {brand: 'Pirento admin', label: 'Blue Dart', big: 'Not answering', note: 'Bookings failed 3 times.'},
  },
  {
    id: 'announcement',
    product: 'pirento',
    title: 'Announcement to everyone',
    channels: quiet,
    sample: {brand: 'Pirento', label: 'News', big: 'Pirento Green is open', note: 'Plant trees and earn credits.'},
  },
  // System messages: sent on the channels the flow needs (a password, a sign-in link, a nominee's text), to people
  // who may have no account. Admin cannot switch them off; they are logged like every other notice.
  {
    id: 'account.security',
    product: 'pirento',
    title: 'Account details asked for (user ID reminder)',
    channels: {dashboard: false, email: true, sms: false, whatsapp: false},
    important: true,
    system: true,
    sample: {brand: 'Pirento', label: 'Your user ID', big: 'asha.verma', note: 'Sign in with this user ID.'},
  },
  {
    id: 'business.account',
    product: 'bharat-id',
    title: 'Bharat ID for Business sign-in details',
    channels: {dashboard: false, email: true, sms: false, whatsapp: false},
    important: true,
    system: true,
    business: true,
    sample: {
      brand: 'Bharat ID for Business',
      label: 'Your user ID',
      big: 'acme.bank',
      note: 'Sign in and change the password.',
    },
  },
  {
    id: 'bharat-id.continue',
    product: 'bharat-id',
    title: 'Link to finish a Bharat ID application',
    channels: {dashboard: false, email: true, sms: true, whatsapp: false},
    important: true,
    system: true,
    sample: {brand: 'Bharat ID', label: 'Your application', big: 'Continue', note: 'Finish your video KYC and eSign.'},
  },
  {
    id: 'vault.release',
    product: 'vault',
    title: 'Vault released to a nominee',
    channels: {dashboard: false, email: false, sms: true, whatsapp: false},
    important: true,
    system: true,
    sample: {
      brand: 'Pirento Vault',
      label: 'You are a nominee',
      big: 'Open what was left for you',
      note: 'A code goes to this mobile.',
    },
  },
  {
    id: 'general',
    product: 'pirento',
    title: 'Anything else',
    channels: quiet,
    sample: {brand: 'Pirento', label: 'Your account', big: 'Updated', note: 'A change on your account.'},
  },
];

export const noticeEvent = (id) => NOTICE_EVENTS.find((e) => e.id === id) ?? NOTICE_EVENTS.at(-1);

/** Who an event is for: the team, a business (Bharat ID for Business, Intern companies) or a customer. */
export const audienceOf = (e) => (e.staff ? 'team' : e.business ? 'business' : 'customer');

// Quiet hours, India time: an SMS or WhatsApp that is not important waits until the morning.
export const QUIET_HOURS = {from: 21, to: 8};

/** When a message that may wait should go: null to send now, else 08:00 India time next. */
export function quietUntil(now = new Date()) {
  const india = new Date(now.getTime() + 330 * 60_000);
  const hour = india.getUTCHours();
  if (hour >= QUIET_HOURS.to && hour < QUIET_HOURS.from) return null;
  const day = Date.UTC(
    india.getUTCFullYear(),
    india.getUTCMonth(),
    india.getUTCDate() + (hour >= QUIET_HOURS.from ? 1 : 0),
  );
  return new Date(day + QUIET_HOURS.to * 3_600_000 - 330 * 60_000);
}

const oneLine = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** The link a notice points to, made absolute for messages that leave the site. */
const full = (link, site) => (link ? (/^https?:/.test(link) ? link : `${site}${link}`) : '');

/**
 * How one notice reads on each channel. Dashboard: the row as given. Email: a subject and the lines of the body.
 * SMS: one line within 300 characters. WhatsApp: the four values of the approved "pirento_update" template (no new
 * lines, each within 1024 characters, as Meta requires) and the same as free text for an open chat.
 */
export function renderNotice(n, site = 'https://pirento.com') {
  const link = full(n.link, site);
  const brand = oneLine(n.brand || 'Pirento');
  const label = oneLine(n.label);
  const big = oneLine(n.big);
  const note = oneLine(n.note);
  const sms = `${brand}: ${label} - ${big}. ${note}${link ? ` ${link}` : ''}`;
  return {
    dashboard: {brand, label, big, note, link: n.link ?? ''},
    email: {subject: `${brand}: ${big} · ${label}`, lines: [label, big, note, link].filter(Boolean)},
    sms: sms.length > 300 ? `${sms.slice(0, 297)}...` : sms,
    whatsapp: {
      template: [brand, label, big, `${note}${link ? ` ${link}` : ''}`].map((v) => v.slice(0, 1024) || '-'),
      text: [`*${brand}*`, `${label}: *${big}*`, note, link].filter(Boolean).join('\n'),
    },
  };
}
