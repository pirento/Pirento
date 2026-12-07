// The ten Pirento products. Every line here describes what the product does
// today and what it does not do yet. Keep it that way: no numbers or claims
// that are not true.
import {PRODUCT_COLOURS, textOn} from './brand.js';
import {PRODUCT_DETAILS} from './productDetails.js';
import {LOCK_DAYS, SALE_HOLD_DAYS} from './one.js';
import {GIFTOX} from './giftox.js';

// Pirento One and Vault open only once the person's Bharat ID is issued (enforced by those services).
const bharatIdFirst = (name) => ({
  title: 'Get your Bharat ID',
  body: `${name} opens once your Bharat ID is issued: seven short steps, a video KYC and an Aadhaar eSign on Digio, then a review by our team.`,
});

const signIn = {
  title: 'Sign in with a code',
  body: 'A 6-digit code to your mobile or email, no password. One account works on every Pirento site.',
};

// Each product's own site: its status pill, how it works, and its questions.
// Colours come from the brand register (data/brand.js), not from here.
const SITE = {
  legal: {
    pill: 'Accepting clients',
    // `time`: how long the step usually takes, shown beside it on the home page.
    steps: [
      {
        title: 'Pick a service',
        body: 'Every service shows its price and usual time before you start.',
        time: 'A few minutes',
      },
      {
        // Checkout takes a signed-out visitor: one code proves the mobile or email and makes the account.
        title: 'Confirm your mobile or email',
        body: 'No account needed first: a 6-digit code confirms it and we make your account.',
        time: 'About a minute',
      },
      {
        title: 'Answer a few questions',
        body: 'Your state, your setup and what you need. It takes a minute.',
        time: 'About a minute',
      },
      {
        title: 'We do the work',
        body: 'Pay once; follow each step and our notes in your dashboard.',
        time: 'The usual time shown on the service',
      },
    ],
    faq: [
      {
        q: 'Is the price final?',
        a: 'For fixed-price services, yes. For litigation and advisory work you pay for a consultation first, and we quote the full fee after it.',
      },
      {
        q: 'Who does the work?',
        a: 'Our team picks up your order and updates it in your dashboard. When a lawyer, CA or CS works on it, their name, qualification and registration show on your order.',
      },
      {
        q: 'Can I talk to someone first?',
        a: 'Yes. Book a 30-minute talk with a lawyer, CA or CS, or write to support.',
      },
      {
        q: 'Can I pay in parts?',
        a: 'For bigger matters, after a consultation our team may quote the work in up to six parts. You pay each part when it opens.',
      },
      {
        q: 'Can I cancel?',
        a: 'Before you pay, yes, from the order. After paying, ask the team on the order; if they cancel it, the money goes back the way you paid: to your wallet, or to your card or UPI.',
      },
      {
        q: 'Do I get an invoice?',
        a: 'Yes. Every paid order gets an invoice, under Receipts in your dashboard.',
      },
      {
        q: 'Who sees my documents?',
        a: 'Papers you add to an order are stored encrypted. Only you and our team can open them.',
      },
    ],
  },
  black: {
    pill: 'Professionals only',
    steps: [
      {
        title: 'Get your Bharat ID',
        body: 'Every professional on Pirento Black works under their own issued Bharat ID.',
      },
      {
        title: 'Send your registration',
        body: 'Your ICAI membership, Bar Council enrolment or tax practitioner number; our team checks it.',
      },
      {
        title: 'Add your clients',
        body: 'A card per client: PAN, GSTIN, address, GST frequency and the services you give them.',
      },
      {
        title: 'Do the work, file the returns',
        body: 'Their books, documents and returns, with every client’s due dates in one list. Work is billed to you once a day.',
      },
    ],
    faq: [
      {
        q: 'Who can use Pirento Black?',
        a: 'Only CAs, advocates and tax professionals our team has approved, each with their own issued Bharat ID. It is not a self-service app for taxpayers.',
      },
      {
        q: 'Whose data goes in?',
        a: 'Your clients’. You put in each client’s details, invoices, bills and bank statements, and you answer to them for it.',
      },
      {
        q: 'Does it file with the GST portal and the income tax department?',
        a: 'Through a GSP and an ERI with the OTPs from the portal, once those providers are connected; until then you file on the portal and mark the return filed here with its acknowledgement.',
      },
      {
        q: 'Are drafts ready to use as they are?',
        a: 'No. Pirento AI drafts from the answers you give; you check every document and figure before you rely on it.',
      },
      {
        q: 'How am I billed?',
        a: 'Work for your clients adds up through the day. The next day one bill is taken from your wallet, or from your bank through auto-pay; you can also pay it at once under Billing.',
      },
      {
        q: 'Can I bring in my Tally, Zoho, Vyapar or Busy data?',
        a: 'Yes: import a sales or purchase register as a CSV and each row becomes a record to check. Live connections to that software are Expected.',
      },
      {
        q: 'How does someone check a document I made?',
        a: 'Every finished paper carries a code like PB-XXXX-XXXX. Anyone can enter it on the Verify page and compare their copy.',
      },
    ],
  },
  green: {
    pill: 'Market open',
    steps: [
      signIn,
      {title: 'Add money to your wallet', body: 'One Pirento wallet pays for everything, by card or UPI.'},
      {
        title: 'Buy or sell credits',
        body: 'Trade carbon credits to 0.01 at the price shown on the chart; money moves in your wallet at once.',
      },
      {
        title: 'Or buy or donate trees',
        body: 'Bought trees grow credits every day once planted: claim them and sell when you like. Donated trees are a gift.',
      },
    ],
    faq: [
      {
        q: 'Who sets the price?',
        a: 'The Pirento Green team. Every change is kept and drawn on the chart; there is no outside exchange price.',
      },
      {
        q: 'How do trees grow credits?',
        a: 'Each drive has a rate: the credits one planted tree grows in a year. Growth counts from the planting date the team records on your order, and you claim it from Green → My trees.',
      },
      {
        q: 'Can I lose money?',
        a: 'Yes. The price can go down as well as up, so a sale can bring back less than you paid.',
      },
      {
        q: 'What is the difference between buying and donating trees?',
        a: 'Bought trees grow carbon credits for you once planted. Donated trees are planted the same way and you see the same planting record, but they grow no credits. A donation is paid to Pirento Green, not to a registered charity, so it carries no 80G tax receipt.',
      },
      {
        q: 'How do I check a certificate?',
        a: 'Every planted investment (PG-…) and donation (PF-…) gets a certificate you download from Green → Certificates. Anyone can check it on Verify with its number or its order number.',
      },
      {q: 'Can I sponsor for my company?', a: 'Yes. Choose the scale that fits at checkout and tell us in the notes.'},
      {
        q: 'How do I know my trees were planted?',
        a: 'Once they are in the ground our team writes the planting record on your order: the site, the date and the spot on the map. You see it in Green → My trees, and you are emailed when it is written.',
      },
    ],
  },
  intern: {
    pill: 'Exams open',
    tracks: ['General', 'Web development', 'Data science', 'Marketing', 'Design'],
    steps: [
      signIn,
      {
        title: 'Learn and pass an exam',
        body: 'Read a track’s lessons, with an AI tutor and a mock interview, then take its timed exam for a free certificate anyone can verify.',
      },
      {
        title: 'Join a programme',
        body: '3, 6, 9 or 12 months from your wallet: live classes, recorded videos and daily, weekly and monthly tasks set for you.',
      },
      {
        title: 'Do real work',
        body: 'Once eligible, paid work from across Pirento is matched to you, and you can apply to internships companies post here.',
      },
      {
        title: 'Finish with a grade',
        body: 'Tasks, work, attendance and lessons make your final mark; passing gives a programme certificate.',
      },
    ],
    faq: [
      {
        q: 'Is there a fee?',
        a: 'The track exams and their certificates are free. The 3, 6, 9 and 12-month programmes are paid from your Pirento wallet; their prices show on the Programme page.',
      },
      {
        q: 'How does paid work happen?',
        a: 'On a programme, once your Bharat ID is issued, you have passed a track exam and filled your profile, work from across Pirento is matched to you. The AI suggests who fits, the team confirms, and approved work is paid into your wallet, which you can withdraw.',
      },
      {
        q: 'Does a certificate get me a job?',
        a: 'It proves you passed our exam. It does not guarantee placement, accreditation or income.',
      },
      {
        q: 'How do live classes work?',
        a: 'Each class has a time and a Meet or Zoom link in your dashboard; pressing Join while it runs counts your attendance. Recordings stay for interns on a programme.',
      },
      {
        q: 'Can my company hire interns here?',
        a: 'Yes. Ask from Intern → Company; once the team approves you, post openings and take applicants from interview to offer, tasks and certificate.',
      },
    ],
  },
  ai: {
    pill: 'Assistant online',
    examples: [
      'I want to start a company with two friends. What do I need?',
      'GST registration kitne din mein ho jaata hai?',
      'Which gift box works for a client thank-you?',
    ],
    steps: [
      signIn,
      {
        title: 'Ask your way',
        body: 'Type or speak in English, Hindi or a mix, or attach a notice or bill to have it explained.',
      },
      {
        title: 'Get answers that know you',
        body: 'It points to the exact Pirento service and price, and, when you ask, reads your own orders, wallet, Bharat ID, Intern and tickets.',
      },
      {
        title: 'Use it everywhere',
        body: 'Ask Pirento AI from any Pirento dashboard; it knows which product you are in.',
      },
    ],
    faq: [
      {q: 'Is this legal advice?', a: 'No. It gives general information. For your matter, book a consultation.'},
      {
        q: 'Are my chats private?',
        a: 'They are saved in your account until you delete them, and sent to our AI provider to answer you.',
      },
      {
        q: 'Can it see my account?',
        a: 'Only yours, and only when you ask about it: your orders, wallet, Bharat ID, Intern and tickets, as short summaries. It never sees anyone else’s.',
      },
      {
        q: 'What happens to a file I attach?',
        a: 'It is sent with that one question to be explained and is not stored; the chat keeps only its name.',
      },
      {
        q: 'Does it remember me?',
        a: 'Only if you switch on Memory and write the notes yourself. You can delete any note, or switch it off, whenever you like.',
      },
      {
        q: 'How many messages can I send?',
        a: 'Everyone gets a free number each day; plans paid from your Pirento wallet give more. Both are shown on this page.',
      },
    ],
  },
  vault: {
    pill: 'Your nominee plan',
    steps: [
      signIn,
      bharatIdFirst('Pirento Vault'),
      {
        title: 'Keep everything',
        body: 'Accounts, investments, policies, money lent and owed, dreams, a will, passwords and documents, each sealed with AES-256-GCM.',
      },
      {
        title: 'Confirm with your PIN',
        body: 'Every opening and change asks for your Bharat ID PIN, and goes in your log.',
      },
      {
        title: 'Choose for your nominee',
        body: 'Mark what goes to the nominee in your Bharat ID. We check in when you are quiet, and release only after a verified death certificate.',
      },
    ],
    faq: [
      {
        q: 'Can Pirento read my vault?',
        a: 'Pirento holds the key, so its servers can decrypt your data. This is not end-to-end encryption. Our team never sees what you keep; after a release, only the insurer, policy number and cover of a policy you released, to help your nominee claim it.',
      },
      {
        q: 'When does my nominee get anything?',
        a: 'Only what you marked, and only after we have reminded you in the 4th, 5th and 6th quiet month, called your nominee, and checked a death certificate against the original.',
      },
      {
        q: 'Who is my nominee?',
        a: 'The nominee and emergency contact in your Bharat ID. Change them there, with a change request.',
      },
      {
        q: 'Is it accepted as legal proof?',
        a: 'Every action is confirmed with your Bharat ID PIN and kept in a log chained by hash, so a change shows. We do not promise that any court accepts it, and it is not a will.',
      },
      {
        q: 'Can it fetch my mutual funds and policies?',
        a: "Yes, through Digio's Account Aggregator: you approve once, and they come in again every month until you withdraw consent. It goes live once our Account Aggregator registration is done; until then you add them by hand.",
      },
    ],
  },
  one: {
    pill: 'Partners welcome',
    steps: [
      signIn,
      bharatIdFirst('Pirento One'),
      {title: 'Get your code', body: 'One click gives you a partner code and a link.'},
      {title: 'Share the link', body: 'Clients who open it and order are credited to your code.'},
      {title: 'Watch it grow', body: 'See each referred order and its status in your dashboard.'},
    ],
    faq: [
      {
        q: 'Do I earn commission?',
        a: 'Yes, at your plan’s rate: a share of each order completed through your link goes to your Pirento wallet. Everyone starts on the free plan; a paid plan raises the rate while it runs. No income is guaranteed.',
      },
      {
        q: 'Can I see my clients’ details?',
        a: 'No. You see the order and its status, never their contact details or answers.',
      },
      {
        q: 'How long does a client stay mine?',
        a: `${LOCK_DAYS} days from the first link they open, order or booking you make for them. Your own link never counts for you.`,
      },
      {
        q: 'Does every product pay commission?',
        a: 'Every line in your plan does, except Pirento Capital: it pays none under RBI’s digital lending rules.',
      },
      {
        q: 'When is a wallet purchase paid out?',
        a: `After ${SALE_HOLD_DAYS} days, so a refund in the meantime pays nothing. An order’s share is paid when the order is completed.`,
      },
      {
        q: 'Is TDS taken from my commission?',
        a: 'Only once our finance team switches it on; then add your PAN under Earnings and each credit shows what was kept.',
      },
      {
        q: 'Can I book a service for a client?',
        a: 'Yes, once you pass that product’s short quiz in Training. The client pays for it themselves.',
      },
    ],
  },
  capital: {
    pill: 'Udhar on your Bharat ID',
    steps: [
      {
        title: 'Show your Bharat ID',
        body: 'At the shop, give your mobile, Bharat ID or email and read out the OTP we send you.',
      },
      {
        title: 'Approve each entry',
        body: 'The shop adds what you took; nothing counts until you approve it with your Bharat ID PIN and birth date, or an Aadhaar OTP for big amounts.',
      },
      {
        title: 'One bill a month',
        body: 'On the 1st your entries become one bill. Sign it with your Bharat ID, or Aadhaar eSign for big ones.',
      },
      {
        title: 'Paid on the date',
        body: 'A few days later it is cut from your wallet, or your bank if the wallet is short.',
      },
    ],
    faq: [
      {
        q: 'Does Pirento lend me money?',
        a: 'No. The shop gives you the goods on udhar, or a person you know gives you P2P udhar. Pirento checks, records and collects it.',
      },
      {
        q: 'How is my limit set?',
        a: 'From your Pirento score: your Bharat ID and KYC, how you use your wallet, and how you repaid before. It grows as you pay on time.',
      },
      {
        q: 'Is this my CIBIL score?',
        a: 'No. It is Pirento’s own score. Credit bureau reports are expected once a regulated partner is in place.',
      },
      {
        q: 'What if I do not pay?',
        a: 'After the grace days the bill is a default: Capital closes to you and anyone who checks you sees it, until you pay.',
      },
      {q: 'Is there interest?', a: 'No. Pirento takes a small fee from the shop or lender when a bill is paid.'},
      {
        q: 'What does the shop see?',
        a: 'Only after you read out the OTP: your masked name and mobile, your risk stage and what is safe to give. Never your full details.',
      },
    ],
  },
  'bharat-id': {
    pill: 'Applications open',
    steps: [
      signIn,
      {
        title: 'Fill seven short steps',
        body: 'Contact, personal, documents, address, work, bank, nominee. Each one is saved as you go.',
      },
      {
        title: 'Video KYC on Digio',
        body: 'A short video KYC on Digio checks it is really you; it may ask for your Aadhaar and PAN from DigiLocker.',
      },
      {
        title: 'Sign with Aadhaar',
        body: 'You sign your declaration with Aadhaar eSign on Digio, with a one-time code to your Aadhaar mobile.',
      },
      {title: 'Set your PIN', body: 'A 6-digit PIN only you know, to sign in and to prove it is you later.'},
      {title: 'We review by hand', body: 'Our team checks your details. If something needs a change, we tell you why.'},
      {title: 'Get your ID', body: 'A 10-digit Bharat ID with a QR to its public verify page.'},
    ],
    faq: [
      {q: 'Is Bharat ID a government ID?', a: 'No. It is a Pirento identifier for Pirento products.'},
      {
        q: 'Do you store my Aadhaar number?',
        a: 'No. We check its format and checksum, then keep only the last 4 digits. The same goes for your bank account.',
      },
      {q: 'Can I stop halfway?', a: 'Yes. Each step is saved; come back and continue where you left off.'},
      {
        q: 'What happens to my video?',
        a: 'Your video KYC runs on Digio and stays with Digio; Pirento does not store it. Our team opens it from Digio to check it is you.',
      },
      {
        q: 'Why do I sign a declaration?',
        a: 'It records your details and your consent. You sign it with Aadhaar eSign on Digio and can download the signed copy from your dashboard.',
      },
      {
        q: 'Can I change my details later?',
        a: 'Your contact, address, work, bank and nominee, yes: ask from your dashboard and our team checks the change first. Your name, date of birth and documents were checked by the video KYC and eSign, so ask support if one is wrong.',
      },
      {
        q: 'Who can see my details?',
        a: 'Only the short public facts on the verify page: your masked name, state and issue date. A business sees more only after you approve its request in your dashboard, and you can stop it there.',
      },
      {
        q: 'Can a Bharat ID be suspended?',
        a: 'Yes, if our team finds it misused or wrong. It then stops working everywhere until it is restored, its verify page says so, and we email you why.',
      },
    ],
  },
  giftox: {
    pill: 'Gifting open',
    steps: [
      {title: 'Pick a box', body: 'Six boxes, each with its contents and price.'},
      signIn,
      {title: 'Tell us where', body: 'Recipient name, address, PIN code and the occasion.'},
      {title: 'Track the gift', body: 'Follow it in your dashboard; delivered gifts get a GFT- code.'},
    ],
    faq: [
      {q: 'When will it arrive?', a: 'Our team confirms timing after your order. Delivery dates are not guaranteed.'},
      {q: 'Can I send many boxes?', a: 'Yes, up to 50 of one box in a single order.'},
      {
        q: 'Can I send to many people at once?',
        a: `Yes, up to ${GIFTOX.maxRecipients} people on one order from a sheet. Anyone without an address gets their own link once you pay, open for ${GIFTOX.linkDays} days.`,
      },
      {q: 'Will they see the price?', a: 'Never. The card shows your message and your name, not what you paid.'},
      {
        q: 'Can I put my company’s logo on a box?',
        a: 'On the boxes marked for branding. Our team sends a mockup, and nothing ships until you approve it.',
      },
      {
        q: 'Can I put my own box together?',
        a: `Yes: pick ${GIFTOX.customMin} to ${GIFTOX.customMax} of our items and we pack them for you.`,
      },
      {
        q: 'What if something is wrong with a gift?',
        a: 'Report it from your order; it opens a high-priority ticket with our team.',
      },
    ],
  },
};

export const PRODUCTS = [
  {
    slug: 'legal',
    name: 'Pirento Legal',
    short: 'Legal',
    quote: 'Justice is truth in action.',
    overview: 'Browse legal services, submit a request and track the work our team does for you.',
    highlights: [
      {title: 'Business setup', body: 'Company, LLP, OPC and firm registration with a fixed price.'},
      {title: 'Licences and tax', body: 'GST, FSSAI, IEC, ITR and TDS work handled by our team.'},
      {title: 'Talk to an expert', body: 'Book a paid 30-minute consultation with a lawyer, CA or CS.'},
    ],
    caveat: 'Catalog descriptions are not proof of professional licensing, partner authorization or legal approval.',
    status: 'now',
  },
  {
    slug: 'black',
    name: 'Pirento Black',
    short: 'Black',
    quote: 'For CAs, advocates and tax professionals.',
    overview:
      'The workspace for CAs, advocates and tax professionals: put in your clients’ details, keep their books, make their documents and prepare and file their returns, with every client’s due dates in one list.',
    highlights: [
      {
        title: 'Your clients in one place',
        body: 'A card per client with PAN, GSTIN and the services you give, and their GSTR-1, GSTR-3B and income tax return due dates in one list.',
      },
      {
        title: 'Their books and returns',
        body: 'GST invoices, purchase bills and bank statements read for you, profit and loss, GSTR-1 and GSTR-3B from the books, and the income tax worked in both regimes.',
      },
      {
        title: 'Their documents',
        body: 'Agreements, affidavits, notices and letters in the usual Indian format, with e-stamp and Aadhaar eSign through Digio and your “Drafted by” line.',
      },
    ],
    caveat:
      'Only for professionals our team has approved. Pirento AI drafts from your answers; you check every document and figure. Filing through a GSP and an ERI runs once those providers are connected.',
    status: 'now',
  },
  {
    slug: 'green',
    name: 'Pirento Green',
    short: 'Green',
    quote: 'Invest in the planet.',
    overview: 'A carbon credit market on your Pirento wallet, and plantation drives whose trees grow credits for you.',
    highlights: [
      {title: 'Carbon trading', body: 'Buy and sell carbon credits from your wallet, with the price on a live chart.'},
      {
        title: 'Invest in trees',
        body: 'Pay for trees on a drive and we plant them for you. They grow carbon credits to hold or sell, with a certificate.',
      },
      {
        title: 'Donate trees',
        body: '₹500 a tree, planted as a gift to the planet, with a Pirento Foundation certificate. No credits.',
      },
    ],
    caveat:
      'The credit price is set by the Pirento Green team and can go down as well as up. Credits are held on Pirento; they are not a deposit or a guaranteed return.',
    status: 'now',
  },
  {
    slug: 'intern',
    name: 'Pirento Intern',
    short: 'Intern',
    quote: 'The expert in anything was once a beginner.',
    overview:
      'Learn a track, prove it in the exam, then join a 3 to 12-month programme: live classes, AI-set tasks, paid work across Pirento and a graded certificate.',
    highlights: [
      {
        title: 'Programmes',
        body: '3, 6, 9 or 12 months of lessons, recorded videos, live classes and daily, weekly and monthly tasks.',
      },
      {
        title: 'Paid work',
        body: 'Eligible interns get real work from across Pirento, reviewed and paid into their wallet on approval.',
      },
      {
        title: 'Exams and certificates',
        body: 'A timed final exam per track; passing gives a certificate with a code and QR anyone can verify.',
      },
    ],
    caveat:
      'Participation does not guarantee employment, placement, accreditation or income. Paid work depends on the work available and is paid only once approved.',
    status: 'now',
  },
  {
    slug: 'ai',
    name: 'Pirento AI',
    short: 'AI',
    quote: 'The future belongs to those who prepare for it today.',
    overview:
      'Ask the Pirento assistant which service fits your need, or about your own orders, wallet, Bharat ID and Intern, in English or Hindi.',
    highlights: [
      {title: 'Knows the catalog', body: 'Answers with real Pirento services, prices and links.'},
      {
        title: 'Knows your account',
        body: 'When you ask, it reads your own orders, wallet, Bharat ID, Intern and tickets, and nobody else’s.',
      },
      {
        title: 'Everywhere you work',
        body: 'Ask from any Pirento dashboard, by typing or speaking, or attach a notice or bill to have it explained. Free daily messages, more with a plan.',
      },
    ],
    caveat: 'AI answers can be wrong and are not legal, tax or financial advice. Check before you act.',
    status: 'now',
  },
  {
    slug: 'vault',
    name: 'Pirento Vault',
    short: 'Vault',
    quote: 'Privacy is not an option, it is a right.',
    overview:
      'Keep your accounts, investments, policies, passwords and documents sealed, and choose what goes to your nominee.',
    highlights: [
      {
        title: 'Everything you keep',
        body: 'Bank and other accounts, mutual funds, stocks, ETFs, insurance, money lent and owed, dreams and a will.',
      },
      {
        title: 'Confirmed with Bharat ID',
        body: 'Every opening and change asks for your Bharat ID PIN and goes in a hash-chained log.',
      },
      {
        title: 'For your nominee',
        body: 'Released only after reminders, a call to your nominee and a verified death certificate.',
      },
    ],
    caveat:
      'Vault is not zero-knowledge or end-to-end encrypted. It is not a will, and we do not promise that any court accepts its records. Fetching investments through Digio goes live once our Account Aggregator registration is done; API Setu checks certificates only from the bodies connected to it, and the rest are checked by hand.',
    status: 'now',
  },
  {
    slug: 'one',
    name: 'Pirento One',
    short: 'One',
    quote: 'Alone we can do so little; together we can do so much.',
    overview:
      'A membership for selling every Pirento product: a link for each, clients who stay yours, and commission on what they buy.',
    highlights: [
      {title: 'Sell every product', body: 'A link and QR for each product, and booking a service for a client.'},
      {title: 'Clients stay yours', body: 'Whoever opens your link first stays your client for a year.'},
      {title: 'Clear earnings', body: 'A rate for each line, a monthly statement and TDS shown against your PAN.'},
    ],
    caveat:
      'Commission depends on your plan’s rates and on sales not being cancelled or refunded; Pirento Capital earns none. No income is guaranteed.',
    status: 'now',
  },
  {
    slug: 'capital',
    name: 'Pirento Capital',
    short: 'Capital',
    quote: "Capital isn't scarce; vision is.",
    overview:
      'Udhar at any shop on your Bharat ID, a credit score that grows as you repay, and P2P udhar between people.',
    highlights: [
      {
        title: 'Shop udhar',
        body: 'A shop verifies you with an OTP, sees what is safe to give, and you approve each entry.',
      },
      {title: 'Credit profile', body: 'A Pirento score, five risk stages, and a limit that grows as you pay on time.'},
      {title: 'P2P udhar', body: 'Give udhar to people you know, with no interest, repaid on the date you set.'},
    ],
    caveat:
      'Pirento does not lend money: shops and people give udhar, and Pirento checks, records and collects it. The score is Pirento’s own, not a CIBIL score; bureau reports and P2P with interest are expected.',
    status: 'now',
  },
  {
    slug: 'bharat-id',
    name: 'Bharat ID',
    short: 'Bharat ID',
    quote: 'Identity is the foundation of trust.',
    overview: 'One reviewed identity for every Pirento product, with a public verify page.',
    highlights: [
      {title: 'Apply once', body: 'Submit your details. Our team reviews them and issues your ID.'},
      {title: '10-digit ID', body: 'A checksum catches a mistyped digit before it reaches us.'},
      {title: 'Public verify', body: 'Anyone can check an ID with its number or QR code.'},
    ],
    caveat: 'Bharat ID is an application identifier, not a government identity credential.',
    status: 'now',
  },
  {
    slug: 'giftox',
    name: 'Giftox',
    short: 'Giftox',
    quote: 'The best gifts are those given from the heart.',
    overview: 'Six ready gift boxes for teams, clients and festivals, delivered to the address you give.',
    highlights: [
      {title: 'Six boxes', body: 'From ₹1,499 to ₹5,999, each with its contents listed.'},
      {title: 'Send to anyone', body: 'Give the recipient’s name, address and PIN code at checkout.'},
      {title: 'Track it', body: 'Every gift order shows its progress in your dashboard.'},
    ],
    caveat: 'Delivery dates, inventory and corporate partnerships are not guaranteed.',
    status: 'now',
  },
].map((p) => {
  const {dark, accent} = PRODUCT_COLOURS[p.slug];
  return {...p, ...SITE[p.slug], ...PRODUCT_DETAILS[p.slug], color: accent, dark, onColor: textOn(accent, dark)};
});

export const getProduct = (slug) => PRODUCTS.find((p) => p.slug === slug) ?? null;
