// All site copy lives here; components only render it.
import {COMPANY, PRODUCTS, SALE_HOLD_DAYS, SERVICES, LEGAL_CATALOGUE} from '@pirento/shared';

export const brand = {
  name: 'Pirento',
  // Pirento Ecosystem is a brand; the company behind it is Venturecore.
  legalName: COMPANY.legalName,
  cin: COMPANY.cin,
  gstin: COMPANY.gstin,
  email: 'hello@pirento.com',
  supportEmail: COMPANY.supportEmail,
  status: 'Legal services open',
  motto: 'One account. Every record in one place.',
};

// Each product site's navbar: its own three links and its main button, which leads into what the product does.
// Signed out, the bar adds "Sign in"; signed in, "Dashboard".
export const productNav = {
  legal: {
    links: [
      ['Services', '/legal/services'],
      ['How it works', '/legal#how'],
      ['Questions', '/legal#faq'],
    ],
    cta: ['Book a service', '/legal/services', 'Book'],
  },
  black: {
    links: [
      ['Services', '/black#services'],
      ['How it works', '/black#how'],
      ['Questions', '/black#faq'],
    ],
    cta: ['Join as a professional', '/black/dashboard', 'Join'],
  },
  green: {
    links: [
      ['Market', '/green/dashboard/market'],
      ['Drives', '/green#services'],
      ['How it works', '/green#how'],
      ['Questions', '/green#faq'],
    ],
    cta: ['Start trading', '/green/dashboard/market', 'Trade'],
  },
  giftox: {
    links: [
      ['Gift boxes', '/giftox#services'],
      ['How it works', '/giftox#how'],
      ['Questions', '/giftox#faq'],
    ],
    cta: ['Send a gift', '/giftox#services', 'Gift'],
  },
  intern: {
    links: [
      ['Tracks', '/intern#more'],
      ['Programmes', '/intern#programmes'],
      ['How it works', '/intern#how'],
      ['Questions', '/intern#faq'],
    ],
    cta: ['Take an exam', '/intern/dashboard/exams', 'Exams'],
  },
  vault: {
    links: [
      ['What you get', '/vault#features'],
      ['How it works', '/vault#how'],
      ['Questions', '/vault#faq'],
    ],
    cta: ['Open my vault', '/vault/dashboard', 'Open'],
  },
  ai: {
    links: [
      ['What it does', '/ai#features'],
      ['Everywhere', '/ai#everywhere'],
      ['Plans', '/ai#plans'],
      ['Questions', '/ai#faq'],
    ],
    cta: ['Start a chat', '/ai/dashboard', 'Chat'],
  },
  one: {
    links: [
      ['Plans', '/one/dashboard/plans'],
      ['How it works', '/one#how'],
      ['Questions', '/one#faq'],
    ],
    cta: ['Become a partner', '/one/dashboard', 'Join'],
  },
  capital: {
    links: [
      ['What it does', '/capital#features'],
      ['How it works', '/capital#how'],
      ['Questions', '/capital#faq'],
    ],
    cta: ['See my credit', '/capital/dashboard', 'Open'],
    business: '/capital/business', // Pirento Capital for Business: its own pages, linked from the footer
  },
  'bharat-id': {
    links: [
      ['Apply', '/bharat-id#apply'],
      ['Checks', '/bharat-id#checks'],
      ['Questions', '/bharat-id#faq'],
      ['For business', '/bharat-id/business'],
    ],
    cta: ['Apply now', '/bharat-id/start', 'Apply'],
  },
};

export const nav = [
  {label: 'Home', to: '/'},
  {label: 'Products', to: '/products'},
  {label: 'About', to: '/about'},
  {label: 'Legal', to: '/legal'},
  {label: 'Verify', to: '/verify'},
  {label: 'Support', to: '/support'},
];

// The footer's link columns. Product sites swap the first column for their own links.
export const footer = {
  company: [
    {label: 'About us', to: '/about'},
    {label: 'The Pirento family', to: '/about#family'},
    {label: 'Support', to: '/support'},
    {label: 'Verify a record', to: '/verify'},
    {label: 'Start a business', to: '/start-business'},
    {label: 'Service status', to: '/status'},
  ],
  legal: [
    {label: 'Terms and Conditions', to: '/terms'},
    {label: 'Privacy Policy', to: '/privacy'},
    {label: 'Refunds and cancellations', to: '/refunds'},
    {label: 'Grievance officer', to: '/grievance'},
  ],
  note: 'Pirento Ecosystem is our brand. Business partner of Vakilsearch.',
};

export const socials = [
  {name: 'X (Twitter)', href: 'https://x.com/pirento', icon: 'twitter'},
  {name: 'LinkedIn', href: 'https://www.linkedin.com/company/pirento', icon: 'linkedin'},
  {name: 'Instagram', href: 'https://www.instagram.com/pirento_', icon: 'instagram'},
];

const priced = SERVICES.filter((s) => s.price);

// Counted from the catalog itself, so these numbers are always true.
export const stats = [
  {value: String(PRODUCTS.length), label: 'products on one account'},
  {value: String(SERVICES.filter((s) => s.product === 'legal').length), label: 'legal services listed'},
  {value: String(LEGAL_CATALOGUE.length), label: 'legal categories'},
  {value: `₹${Math.min(...priced.map((s) => s.price))}`, label: 'lowest fixed price'},
];

export const home = {
  title: 'One account. / Ten products. / Every record kept.',
  highlight: 'One account.',
  intro:
    'Pirento brings <strong>legal work, tax filing, identity, storage and learning</strong> under one sign-in and one wallet. You see what we do for you, step by step.',
  pillars: {
    label: 'One account',
    title: 'Sign in once. / It all comes along.',
    items: [
      {
        title: 'One sign-in',
        body: 'An emailed 6-digit code opens every Pirento site. No password to forget.',
        to: '/login',
        cta: 'Sign in',
      },
      {
        title: 'One wallet',
        body: 'Pay for Legal, Black, Green and Giftox from the same balance, in paise, with every move on record.',
        to: '/dashboard',
        cta: 'Open the wallet',
      },
      {
        title: 'One identity',
        body: 'Bharat ID: reviewed once by our team, with a public page anyone can check.',
        to: '/bharat-id',
        cta: 'About Bharat ID',
      },
    ],
  },
  marquee: 'Ten products, one account',
  // Under each family stack: how to move it.
  stackHint: 'Swipe left for the next card',
  stackBack: 'Swipe right to go back',
  ecosystem: {
    label: 'Ecosystem',
    title: 'Ten products, / grouped by need.',
    intro: 'Each product does one job well. Your account, wallet and identity carry across all of them.',
    // How the products are grouped on the home page. Every product appears once.
    groups: [
      {title: 'Paperwork and compliance', body: 'Registrations, filings and legal help.', products: ['legal', 'black']},
      {title: 'Identity and safekeeping', body: 'Who you are, and what you keep.', products: ['bharat-id', 'vault']},
      {
        title: 'Learn, refer, plan',
        body: 'Certificates, referrals and loan planning.',
        products: ['intern', 'one', 'capital'],
      },
      {title: 'Give', body: 'Trees and carbon credits, boxes at a door.', products: ['green', 'giftox']},
      {title: 'Ask', body: 'Not sure where to start? Ask in your words.', products: ['ai']},
    ],
  },
  how: {
    label: 'How it works',
    title: 'Simple from / the first click.',
    steps: [
      {title: 'Pick a service', body: 'Browse the catalog. Every price is shown before you start.'},
      {title: 'Sign in with a code', body: 'A 6-digit code to your mobile or email, no password to remember.'},
      {title: 'Share your details', body: 'Our team picks up the work and keeps you updated.'},
      {title: 'Track every step', body: 'Orders, payments and documents stay in your account.'},
    ],
  },
  legal: {
    label: 'Pirento Legal',
    title: 'Legal work, / priced up front.',
    intro:
      'Company registration, licences, GST, ITR and trademark work. Fixed price where the work is fixed; a paid consultation where it depends on your matter.',
  },
  numbers: {label: 'In numbers', title: 'Counted, / not claimed.'},
  faq: {
    label: 'Questions',
    title: 'Before you / begin.',
    items: [
      {
        q: 'Do I need a separate account for each product?',
        a: 'No. One Pirento account works across every product, with one wallet and one identity.',
      },
      {
        q: 'How do I sign in?',
        a: 'Enter your email and we send a 6-digit code. There is no password to remember.',
      },
      {
        q: 'Why do some legal services say "consultation"?',
        a: 'For litigation, advisory and immigration work the cost depends on your matter. You book a paid consultation and we quote the full fee after it.',
      },
      {
        q: 'Which products can I use today?',
        a: 'Products marked "Now" are open. Products marked "Expected" are being built and say clearly what is not available yet.',
      },
      {
        q: 'Is Bharat ID a government ID?',
        a: 'No. Bharat ID is a Pirento application identifier. It is not a government identity credential.',
      },
    ],
  },
  contact: {
    label: 'Contact',
    title: 'Have a matter? / Let’s talk.',
    // The contact form at the end of most pages; what it sends lands in admin → Enquiries.
    form: {
      title: 'Write to us',
      intro: 'Tell us what you need. The team replies by email, or calls if you leave a number.',
      service: 'Which service is it about? (optional)',
      sent: 'Thank you. Your message reached the team; the reply comes to your email.',
    },
  },
};

// The sign-in pages. Product sites use their own quote and overview from packages/shared instead.
export const login = {
  ecosystem: {
    eyebrow: 'Pirento Ecosystem',
    quote: 'One account. Every record in one place.',
    line: 'Sign in once to use your orders, wallet and ID.',
  },
  staff: {
    eyebrow: 'Pirento Admin',
    quote: 'The console for the Pirento team.',
    line: 'Staff ID and password only. Every sign-in attempt is logged.',
  },
};

// The Terms and Conditions at /terms. Sections 1–5 come from the earlier Pirento site; 6 and 7 describe how
// accounts here actually work. Bump TERMS_VERSION (packages/shared/src/account/rules.js) whenever this changes.
export const terms = {
  updated: '20 November 2026',
  sections: [
    {
      title: 'Agreement to terms',
      body: [
        'These Terms and Conditions are a legally binding agreement between you, whether personally or on behalf of an entity ("you"), and Venturecore Solutions Private Limited, which runs the Pirento Ecosystem brand ("Pirento", "we", "us" or "our"), about your access to and use of our websites and any related media, mobile website or app (together, the "Site").',
      ],
    },
    {
      title: 'Intellectual property',
      body: [
        'Unless stated otherwise, the Site is our property. Its source code, databases, functions, software, designs, audio, video, text, photographs and graphics (the "Content") and the trademarks, service marks and logos on it (the "Marks") are owned or controlled by us or licensed to us, and are protected by copyright and trademark laws.',
      ],
    },
    {
      title: 'What you confirm',
      list: [
        'All the information you give when you create an account is true, accurate, current and complete.',
        'You will keep that information accurate and update it when it changes.',
        'You have the legal capacity to agree to these terms, and you will follow them.',
        'You will not use the Site through automated or non-human means such as bots or scripts.',
      ],
    },
    {
      title: 'Prohibited activities',
      body: [
        'You may not use the Site for any purpose other than the one we make it available for. The Site may not be used for commercial work except where we specifically endorse or approve it.',
      ],
    },
    {
      title: 'Your account and its security',
      list: [
        'You sign in with a one-time code sent to your mobile or email, through your Bharat ID, or with your user ID and password.',
        'Keep your password and codes to yourself. Pirento staff will never ask you for them.',
        'You are responsible for what happens under your account until you tell us it has been misused.',
      ],
    },
    {
      title: 'Closing your account',
      body: [
        'You can ask us to delete your account from your dashboard. Once approved, we remove your profile and the personal data each product keeps; orders and payments stay on record without your name, for accounts and tax records. An account holding wallet money is closed only after the money is withdrawn.',
      ],
    },
    {
      title: 'Governing law',
      body: [
        'These terms are governed by the laws of India. You and Pirento agree that the courts of India have exclusive jurisdiction over any dispute arising from them.',
      ],
    },
  ],
};

// Each product's own dashboard: the sections in its sidebar, in order (the first is /<slug>/dashboard).
// Every product shows the one Pirento wallet (same balance everywhere) and links to the one support desk.
// Every dashboard's sidebar is grouped under headings, like Pirento Black's: the product's own work first, then
// what it sells, then the account (receipts, the one wallet, the one support desk). `g` tags a run of sections.
const g = (group, ...items) => items.map((x) => ({...x, group}));
const SHARED_SECTIONS = [
  {id: 'wallet', label: 'Wallet', icon: 'wallet'},
  {id: 'support', label: 'Support', icon: 'help', support: true},
];
const ACCOUNT = (...own) => g('Account', ...own, ...SHARED_SECTIONS);
const OVERVIEW = {id: 'overview', label: 'Overview', icon: 'overview'};
const RECEIPTS = {id: 'receipts', label: 'Receipts', icon: 'receipts'};
/** Products with a single page of their own. */
export const SINGLE_PAGE_SECTIONS = [
  ...g('Home', {id: 'overview', label: 'Dashboard', icon: 'overview'}),
  ...ACCOUNT(),
];
const DOCUMENTS = {id: 'documents', label: 'Documents', icon: 'documents'};
export const productDashboards = {
  legal: [
    ...g('My matters', OVERVIEW, {id: 'orders', label: 'My requests', icon: 'orders'}, DOCUMENTS, {
      id: 'consultations',
      label: 'Consultations',
      icon: 'consultations',
    }),
    ...g(
      'Do it yourself',
      {id: 'make', label: 'Make a document', icon: 'make'},
      {id: 'cases', label: 'Court cases', icon: 'cases'},
    ),
    ...g('Book', {id: 'services', label: 'Areas of law', icon: 'services'}),
    ...ACCOUNT(RECEIPTS),
  ],
  black: [
    {id: 'overview', label: 'Overview', icon: 'overview', group: 'Practice'},
    {id: 'practice', label: 'Clients', icon: 'practice', group: 'Practice'},
    {id: 'billing', label: 'Billing', icon: 'billing', group: 'Practice'},
    {id: 'invoices', label: 'Invoices', icon: 'invoices', group: 'Client books'},
    {id: 'bank', label: 'Bank and bills', icon: 'bank', group: 'Client books'},
    {id: 'clients', label: 'Customers', icon: 'clients', group: 'Client books'},
    {id: 'reports', label: 'Reports and audit', icon: 'reports', group: 'Client books'},
    {id: 'gst', label: 'GST returns', icon: 'gst', group: 'Returns'},
    {id: 'itr', label: 'Income tax', icon: 'itr', group: 'Returns'},
    {id: 'filings', label: 'Filings', icon: 'filings', group: 'Returns'},
    {id: 'studio', label: 'Make a document', icon: 'make', group: 'Documents'},
    {id: 'services', label: 'Book our team', icon: 'services', group: 'Our team'},
    {id: 'orders', label: 'Team orders', icon: 'orders', group: 'Our team'},
    {...DOCUMENTS, label: 'Order files', group: 'Our team'},
    ...ACCOUNT(RECEIPTS),
  ],
  green: [
    ...g(
      'My impact',
      OVERVIEW,
      {id: 'portfolio', label: 'Portfolio', icon: 'portfolio'},
      {id: 'market', label: 'Carbon market', icon: 'market'},
    ),
    ...g(
      'Trees',
      {id: 'trees', label: 'My trees', icon: 'trees'},
      {id: 'certificates', label: 'Certificates', icon: 'certificates'},
      {id: 'monthly', label: 'Monthly trees', icon: 'repeat'},
      {id: 'events', label: 'Planting days', icon: 'calendar'},
      {id: 'teams', label: 'Teams', icon: 'team'},
    ),
    ...g(
      'Sponsor',
      {id: 'orders', label: 'My sponsorships', icon: 'orders'},
      {id: 'services', label: 'Plantation drives', icon: 'services'},
    ),
    ...ACCOUNT(RECEIPTS),
  ],
  giftox: [
    ...g('My gifts', OVERVIEW, {id: 'orders', label: 'My gift orders', icon: 'orders'}),
    ...g(
      'Send',
      {id: 'services', label: 'Gift boxes', icon: 'services'},
      {id: 'build', label: 'Build a box', icon: 'build'},
      {id: 'bulk', label: 'Send to many', icon: 'bulk'},
      {id: 'dates', label: 'Gift dates', icon: 'calendar'},
      {id: 'business', label: 'For companies', icon: 'company'},
    ),
    ...ACCOUNT(RECEIPTS),
  ],
  intern: [
    ...g(
      'Learn',
      OVERVIEW,
      {id: 'learn', label: 'Learn', icon: 'learn'},
      {id: 'exams', label: 'Exams', icon: 'exams'},
      {id: 'certificates', label: 'Certificates', icon: 'certificates'},
      {id: 'progress', label: 'Progress', icon: 'progress'},
    ),
    ...g(
      'Programme',
      {id: 'programme', label: 'Programme', icon: 'programme'},
      {id: 'tasks', label: 'Tasks', icon: 'tasks'},
      {id: 'classes', label: 'Live classes', icon: 'classes'},
      {id: 'work', label: 'Paid work', icon: 'work'},
    ),
    ...g(
      'Jobs',
      {id: 'openings', label: 'Openings', icon: 'openings'},
      {id: 'internships', label: 'Internships', icon: 'internships'},
      {id: 'profile', label: 'Profile', icon: 'profile'},
    ),
    ...g(
      'Organisations',
      {id: 'company', label: 'Company', icon: 'company'},
      {id: 'college', label: 'College', icon: 'college'},
    ),
    ...ACCOUNT(),
  ],
  vault: [
    ...g(
      'My vault',
      OVERVIEW,
      {id: 'records', label: 'Records', icon: 'records'},
      {id: 'files', label: 'Documents', icon: 'files'},
      {id: 'passwords', label: 'Passwords', icon: 'passwords'},
      {id: 'linked', label: 'Linked accounts', icon: 'linked'},
      {id: 'papers', label: 'From Pirento', icon: 'certificates'},
    ),
    ...g(
      'Plan ahead',
      {id: 'networth', label: 'Net worth', icon: 'networth'},
      {id: 'calendar', label: 'Calendar', icon: 'calendar'},
      {id: 'will', label: 'Will', icon: 'will'},
      {id: 'legacy', label: 'Nominee and legacy', icon: 'legacy'},
      {id: 'family', label: 'Family', icon: 'family'},
    ),
    ...ACCOUNT({id: 'security', label: 'Security', icon: 'security'}, {id: 'plans', label: 'Plans', icon: 'plans'}),
  ],
  ai: [
    ...g('Pirento AI', {id: 'overview', label: 'Chat', icon: 'chat'}, {id: 'memory', label: 'Memory', icon: 'memory'}),
    ...ACCOUNT({id: 'plans', label: 'Plans', icon: 'plans'}),
  ],
  one: [
    ...g(
      'Sell',
      OVERVIEW,
      {id: 'sell', label: 'Sell', icon: 'sell'},
      {id: 'referrals', label: 'Referrals', icon: 'referrals'},
      {id: 'earnings', label: 'Earnings', icon: 'earnings'},
    ),
    ...g(
      'Grow',
      {id: 'training', label: 'Training', icon: 'training'},
      {id: 'plans', label: 'Plans', icon: 'plans'},
      {id: 'certificate', label: 'Certificate', icon: 'certificates'},
    ),
    ...ACCOUNT(),
  ],
  capital: [
    ...g(
      'Udhar',
      OVERVIEW,
      {id: 'approvals', label: 'Approvals', icon: 'approvals'},
      {id: 'bills', label: 'Bills', icon: 'bills'},
      {id: 'p2p', label: 'P2P udhar', icon: 'p2p'},
      {id: 'shops', label: 'My shops', icon: 'shops'},
    ),
    ...g(
      'Terms and cover',
      {id: 'agreement', label: 'Agreement', icon: 'agreement'},
      {id: 'insurance', label: 'Insurance', icon: 'insurance'},
      {id: 'autopay', label: 'Bank auto-pay', icon: 'autopay'},
    ),
    ...ACCOUNT(),
  ],
  'bharat-id': [
    ...g(
      'My ID',
      OVERVIEW,
      {id: 'apply', label: 'Application', icon: 'apply'},
      {id: 'sharing', label: 'Sharing', icon: 'sharing'},
    ),
    ...g('Security', {id: 'pin', label: 'PIN', icon: 'passwords'}, {id: 'safety', label: 'Safety', icon: 'security'}),
    ...ACCOUNT(),
  ],
};

// The app products' dashboards (Intern, Vault, One, Bharat ID): headings and the words on each section.
// Bharat ID for Business: the public page, the request form, the business dashboard and its API reference.
// Pirento Capital for Business: the console where a business onboards, then gives udhar and gets paid.
export const capitalBusiness = {
  public: {
    title: 'Give udhar / on a Bharat ID.',
    hl: 'on a Bharat ID.',
    intro:
      'For shops and businesses: see a customer’s risk before you hand over the goods, they approve every entry, and Pirento collects each month’s bill for you.',
    ask: 'Request access',
    signIn: 'Business dashboard login',
    // The closing block of /capital/business: one door for each.
    doors: {
      login: {
        title: 'Approved already?',
        body: 'Log in to your business dashboard with the email your business joined with. The link also came by email when our team approved you.',
      },
      request: {
        title: 'New here?',
        body: 'Send your company, GSTIN, PAN, address and contact. No sign-in needed; our team checks it and writes to you.',
      },
    },
    how: {
      label: 'How it works',
      title: 'From request / to live.',
      steps: [
        {title: 'Request', body: 'Send your company, GSTIN, PAN, address and contact. No sign-in needed.'},
        {
          title: 'Approved',
          body: 'Our team checks it. Your account is made and a sign-in link comes by email and SMS.',
        },
        {
          title: 'Live review',
          body: 'Sign in, add the owner’s issued Bharat ID, check the details and agree to the terms.',
        },
        {title: 'Live', body: 'Once the team approves, find customers, verify them with an OTP and give udhar.'},
      ],
    },
    // The card on Capital's home page that leads here, drawn like Pirento Foundation's panel.
    panel: {
      side: ['For shops and businesses', 'Approved by Pirento'],
      title: ['See the risk.', 'Give udhar.', 'Get paid.'],
      link: 'Open Pirento Capital for Business',
      note: 'A business joins with a request; Pirento’s team approves it. The business then works in its own dashboard, apart from the owner’s own Capital.',
    },
    home: {
      intro:
        'Pirento Capital for Business is the side for shops: see a customer’s risk before you hand over the goods, get paid every month, and start Bharat IDs for your customers.',
    },
    gets: {
      label: 'What you get',
      title: 'Udhar, / without the guesswork.',
      items: [
        {
          title: 'See the risk first',
          body: 'Find a customer by mobile, Bharat ID or email; after their OTP you see their stage and what is safe to give.',
        },
        {
          title: 'Paid every month',
          body: 'Each customer’s approved udhar becomes one bill on the 1st, collected from their wallet or bank and paid to you.',
        },
        {
          title: 'Bharat ID at your shop',
          body: 'Start a Bharat ID for a customer: their OTP, their details and an Aadhaar check, here. Pirento’s team issues it.',
        },
      ],
    },
    form: {
      page: 'Request access',
      title: 'Tell us about / your business.',
      intro:
        'As on your GST certificate. No sign-in needed; once our team approves it you get a sign-in link by email and SMS.',
    },
    sent: 'Thank you. Our team checks your request and writes to you. Once approved you get a sign-in link by email and SMS.',
  },
  dashboard: {
    title: 'Pirento Capital for Business',
    sections: [
      {id: 'overview', label: 'Overview', icon: 'overview', group: 'Console'},
      {id: 'customers', label: 'Customers', icon: 'customers', group: 'Console'},
      {id: 'ledger', label: 'Ledger', icon: 'ledger', group: 'Console'},
      // need: the least role that may open it (cashier < manager < owner); the service checks the same.
      {id: 'settlements', label: 'Settlements', icon: 'settlements', group: 'Console', need: 'manager'},
      {id: 'enrol', label: 'Customer Bharat ID', icon: 'apply', group: 'Console', need: 'manager'},
      {id: 'company', label: 'Company', icon: 'company', group: 'Account', need: 'owner'},
      {id: 'team', label: 'Team', icon: 'team', group: 'Account', need: 'owner'},
      {id: 'wallet', label: 'Wallet', icon: 'wallet', group: 'Account', to: '/capital/dashboard/wallet'},
      {id: 'support', label: 'Support', icon: 'support', group: 'Account', to: '/support?product=capital'},
    ],
  },
  intro: {
    overview: 'Where your business stands, and what your udhar brought in.',
    customers: 'Find a customer, verify them with the OTP they read out, see what is safe to give, and add udhar.',
    ledger: 'Every entry you added and what the customer said.',
    settlements:
      'On the 1st, each customer’s approved entries become one bill. Paid to your wallet less Pirento’s fee.',
    company: 'The details your business joined with.',
    team: 'Managers and cashiers who work for your business. Money always comes to your wallet.',
    enrol:
      'Start a Bharat ID for a customer at your shop: they read out a code from their mobile, you fill their details with them and run an Aadhaar OTP check. They sign and set their PIN on their own phone; Pirento’s team issues a Basic Bharat ID, Full once they do the video KYC.',
  },
  onboarding: {
    title: 'Bring your business / to Pirento Capital.',
    intro:
      'Give udhar to your customers on their Bharat ID: you see their risk before you hand over the goods, they approve every entry, and the money is collected for you each month.',
    steps: [
      {id: 'request', title: 'Request', body: 'Your company, GSTIN, PAN, address and contact.'},
      {id: 'approved', title: 'Request approved', body: 'Our team checks it and tells you by email and SMS.'},
      {
        id: 'live',
        title: 'Live review',
        body: 'The owner’s issued Bharat ID, the details checked again, the terms agreed.',
      },
      {id: 'go', title: 'Live', body: 'Find customers, verify them with an OTP, give udhar.'},
    ],
    getId: 'Get your Bharat ID',
    needId: 'The owner’s issued Bharat ID is needed to go live. Get it first, then come back.',
    idSuspended: 'Your Bharat ID is suspended. It must be live to go live.',
    idDone: (bid) => `Issued · ${bid}`,
    requested: 'Your request is with our team. You can still change the details until we decide.',
    invited: 'Your request is approved. Check the details below and send them with your Bharat ID to go live.',
    liveReview: 'Your details and Bharat ID are with our team for the final check. You can still change them.',
    rejected: (why) =>
      `Our team could not approve it: ${why || 'no reason given'}. Fix the details and send them again.`,
    paused: (why) =>
      `Your business is paused: ${why}. You cannot add new udhar; bills already made are still collected.`,
    form: {label: 'Details', title: 'Your / company.'},
    consent:
      'I am the owner or authorised for this business. The details are true, and I agree to the Pirento Capital terms for businesses: I give udhar myself, Pirento checks, records and collects it, and takes its fee from each settlement.',
    send: 'Send the request',
    goLive: 'Send for the live review',
    resend: 'Update and send again',
    locked: 'To change these details, write to support with your GST certificate.',
  },
  overview: {
    stats: {
      customers: 'Customers',
      pending: 'Waiting for approval',
      unbilled: 'Approved, not billed yet',
      toReceive: 'To receive',
      received: 'Received',
      defaulted: 'Unpaid (defaults)',
    },
    next: {label: 'Next', title: 'What to / do now.'},
    find: 'Find a customer',
    ledger: 'Open the ledger',
  },
  needsApproval: 'This opens once your business is approved.',
  notYours: (need) => `Only ${need === 'owner' ? 'the owner' : 'the owner or a manager'} opens this.`,
  teamNotOpen: 'The business you work for is not open on Capital yet. The owner hears when it is.',
  qr: {
    label: 'Your shop’s QR',
    title: 'Customers / join by scanning.',
    body: 'A customer scans it, signs in to Pirento and joins your shop themselves: no code to read out. Each udhar is still theirs to approve.',
    copy: 'Copy the link',
    copied: 'Copied',
    print: 'Print',
  },
  remind: {button: 'Remind', sent: 'Reminder sent (once a day at most).'},
  report: {label: 'Report', title: 'A month / as CSV.', month: 'Month', download: 'Download CSV'},
  teamPage: {
    label: 'Team',
    title: 'Who works / for you.',
    empty: 'Only you so far.',
    email: 'Their email',
    mobile: 'Their mobile (optional, for the link by SMS)',
    role: 'Role',
    roles: {
      manager: 'Manager: customers, udhar, settlements, reminders, reports, customer Bharat IDs',
      cashier: 'Cashier: customers and udhar',
    },
    add: 'Add to the team',
    added: 'Added. They get a link by email to open your business dashboard.',
    remove: 'Remove',
  },
  join: {
    label: 'Join a shop',
    title: 'Join / {shop}.',
    intro: 'Join this shop on Pirento Capital. You approve every udhar it adds, with your Bharat ID.',
    signIn: 'Sign in to join',
    button: 'Join this shop',
    joined: 'You have joined. The shop can now add udhar for you to approve.',
    open: 'Open my Capital',
    notFound: 'This QR is not for an open shop.',
  },
  company: {label: 'Company', title: 'As you / joined.', owner: 'Owner', status: 'Status', since: 'Approved on'},
};

export const bharatIdBusiness = {
  webhooks: {
    title: 'Hear about it / at once.',
    intro:
      'We post to your server when a holder allows, declines, stops or lets lapse a consent, and when a check passes or fails, so you need not keep asking.',
    url: 'Webhook URL (https, on your registered website)',
    save: 'Save',
    secret: 'Signing secret',
    copy: 'Copy',
    rotate: 'Make a new secret',
    rotateConfirm: 'Make a new signing secret? The old one stops working at once.',
    events: 'Events',
    how: 'Each body is signed: X-BharatID-Signature is sha256= and the HMAC-SHA256 of the raw body with your secret. Answer 2xx; we try again for about two hours.',
    empty: 'Nothing sent yet.',
  },
  label: 'Bharat ID for Business',
  title: 'Verified people, / with their consent.',
  hl: 'with their consent.',
  intro:
    'An API for banks, NBFCs, schools, colleges, institutes and websites: check a Bharat ID, and with the holder’s consent receive the details they choose to share.',
  ask: 'Request access',
  home: {
    label: 'For business',
    title: 'Use Bharat ID / in your own checks.',
    intro:
      'Banks, NBFCs, schools, colleges, institutes and websites verify Bharat IDs, ask for consent to see details, and check a person holds their ID, through one prepaid API.',
    cta: 'Bharat ID for Business',
  },
  uses: {
    label: 'Who it is for',
    title: 'Wherever you / check people.',
    items: [
      {
        title: 'Banks',
        body: 'Check a customer’s Bharat ID and, with their consent, receive the details they share for KYC.',
      },
      {title: 'NBFCs', body: 'Confirm who an applicant is before a loan, with the details they allow you to see.'},
      {title: 'Schools', body: 'Check parents, guardians and staff at admission or hiring.'},
      {title: 'Colleges and universities', body: 'Check students and staff when they join.'},
      {title: 'Institutes', body: 'Check learners at enrolment for coaching and training courses.'},
      {title: 'Websites and apps', body: 'Check people at sign-up, with one API call.'},
    ],
  },
  gives: {
    label: 'What you get',
    title: 'Two calls, / a sandbox, a dashboard.',
    items: [
      {
        title: 'Verify',
        body: 'Is this Bharat ID issued? You get the holder’s first name and last initial and their state.',
      },
      {
        title: 'Consent',
        body: 'Ask the holder to share chosen details (name, date of birth, address, PAN, last 4 of Aadhaar, mobile). They allow or decline it in their Bharat ID dashboard; you read the details only once they allow it, and never after they revoke it.',
      },
      {
        title: 'Check it is them',
        body: 'Send the person to a Pirento page where they prove they hold the Bharat ID (PIN and date of birth, codes to their mobile and email, Aadhaar OTP or a face check). You only learn whether it passed.',
      },
      {
        title: 'Test keys and a sandbox',
        body: 'Build against sandbox Bharat IDs from the day you are approved; no real person is touched.',
      },
      {title: 'Live keys', body: 'Open after our team checks your company details and your own Bharat ID.'},
    ],
  },
  how: {
    label: 'How it works',
    title: 'From request / to live keys.',
    steps: [
      {title: 'Request access', body: 'Tell us about your organisation and what you will use Bharat ID for.'},
      {title: 'We review it', body: 'Our team checks the request. We take requests only; there is no self sign-up.'},
      {
        title: 'Your sign-in by email',
        body: 'Once approved you get a user ID, a password and the link to your business dashboard.',
      },
      {title: 'Build with test keys', body: 'Make test keys and try every call against the sandbox.'},
      {
        title: 'Company details',
        body: 'Add your registration details; the person signing in gets their own Bharat ID.',
      },
      {title: 'Go live', body: 'Our team approves live access and your live keys open.'},
    ],
  },
  form: {
    label: 'Request access',
    title: 'Tell us / about you.',
    intro: 'Our team reads every request. If it is approved, the sign-in comes to the work email you give here.',
    terms: 'I accept the terms and confirm I may ask on behalf of this organisation.',
    send: 'Send request',
    sent: 'Thank you. Your request is with our team; we write to your work email once it is reviewed.',
  },
  note: 'Bharat ID is a Pirento identifier, not a government ID. Billing is prepaid: you add credit, and each live call takes the price our team sets; test calls are free.',
  checks: {
    label: 'Checking a holder',
    title: 'Pick the strength / the work needs.',
    intro:
      'Our team opens for each business only the methods its work needs. Sensitive work, such as bank and NBFC KYC, uses the stronger ones.',
  },
  sample: {
    label: 'The API',
    title: 'One header, / plain JSON.',
    intro:
      'Send your key as a Bearer token. Test keys (bid_test_…) answer from the sandbox; live keys (bid_live_…) from issued Bharat IDs.',
  },
  dashboard: {
    title: 'Bharat ID for Business',
    none: 'No Bharat ID for Business account is linked to this sign-in.',
    statuses: {
      test: 'Test access: build with test keys. Add your company details and ask for live access when ready.',
      live_review: 'Your live access request is with our team.',
      live: 'Live: your live keys work.',
      suspended: 'Your API keys are paused.',
    },
    steps: ['Approved', 'Company details', 'Your Bharat ID', 'Live review', 'Live'],
    // The console's sidebar, in groups: day-to-day work, building with the API, and the account.
    sections: [
      {id: 'overview', label: 'Overview', icon: 'overview', group: 'Console'},
      {id: 'checks', label: 'Checks', icon: 'checks', group: 'Console'},
      {id: 'consents', label: 'Consents', icon: 'consents', group: 'Console'},
      {id: 'keys', label: 'API keys', icon: 'passwords', group: 'Build'},
      {id: 'docs', label: 'API reference', icon: 'docs', group: 'Build'},
      {id: 'webhooks', label: 'Webhooks', icon: 'webhooks', group: 'Build'},
      {id: 'company', label: 'Company', icon: 'company', group: 'Account'},
      {id: 'billing', label: 'Billing', icon: 'wallet', group: 'Account'},
    ],
  },
};

// The Bharat ID home page: the ways to get one, and the ways to prove it is you afterwards.
export const bharatIdHome = {
  ways: {
    label: 'Get your Bharat ID',
    title: 'Three ways / to apply.',
    intro: 'Whichever way you start, you do the video KYC, the Aadhaar eSign and your PIN yourself.',
    items: [
      {
        title: 'Online, yourself',
        body: 'Sign in to Pirento and fill the application from your Bharat ID dashboard, at your own pace.',
        cta: 'Apply now',
        to: '/bharat-id/start',
      },
      {
        title: 'At an enrolment centre',
        body: 'Scan the centre’s QR with your phone camera and apply on your own phone, with help at hand.',
      },
      {
        title: 'With our team',
        body: 'Give our staff your email and mobile. They can fill the steps with you; a link by email and SMS lets you finish.',
      },
    ],
    reminders: 'Until it is submitted, reminders come by email and SMS after 1, 3 and 7 days, with a link to carry on.',
  },
  auth: {
    label: 'After it is issued',
    title: 'Prove it is you, / the way the moment needs.',
    intro:
      'Sign in to Pirento with your Bharat ID, your 6-digit PIN and your date of birth. When a business checks you, you do it on Pirento’s own page, so they never see your PIN or codes.',
  },
};

// The page an enrolment centre's QR opens on a person's phone, and the poster printed for the centre.
export const bharatIdStart = {
  eyebrow: 'Bharat ID',
  title: 'Get your Bharat ID',
  at: 'You are enrolling at',
  anyway: 'You can still start your application here.',
  steps: [
    'Create your Pirento account, or sign in, on this phone.',
    'Fill seven short steps; each one saves as you go.',
    'Do the video KYC and sign your declaration with Aadhaar eSign, then set your PIN.',
    'Submit. Our team reviews it and your ID comes by email.',
  ],
  create: 'Create my account',
  signIn: 'I already have an account',
  go: 'Start my Bharat ID',
  issued: 'Your Bharat ID is already issued.',
  submitted: 'Your application is already with our team.',
  open: 'Open my Bharat ID',
  staff: 'You are signed in with a staff account. Sign out, then sign in with your own account to apply.',
  poster: {
    title: 'Get your Bharat ID here',
    lines: ['Scan with your phone camera', 'and apply in a few minutes.'],
  },
};

// The Bharat ID steps done on Digio: the video KYC, then the Aadhaar eSign of the declaration.
export const bharatIdVerify = {
  atShop:
    'Your Aadhaar was checked with an OTP at the shop that started your Bharat ID. Your ID is issued Basic; do the video KYC later on your phone for a Full one.',
  off: 'Verification with Digio is not switched on yet. Your saved steps are kept; come back soon.',
  waiting: 'Digio has not finished yet. It can take a few minutes; check again shortly.',
  check: 'Check again',
  continue: 'Continue',
  busy: 'Opening Digio',
  kyc: {
    intro:
      'A short video KYC on Digio checks that it is really you. Keep your Aadhaar and PAN with you; Digio may ask you to share them from DigiLocker.',
    start: 'Start video KYC',
    resume: 'Continue video KYC',
    again: 'Start again',
    done: 'Your video KYC is done.',
    failed: 'Digio could not complete this KYC. Start it again.',
    closed: 'Digio closed before your video KYC was finished.',
  },
  sign: {
    intro: (stamped) =>
      `Sign your declaration with Aadhaar eSign on Digio. It lists your details and your consent${stamped ? ', on e-stamp paper' : ''}; you confirm with a one-time code sent to the mobile linked to your Aadhaar.`,
    start: 'Sign with Aadhaar',
    resume: 'Continue signing',
    done: 'Your declaration is signed.',
    closed: 'Digio closed before the declaration was signed.',
  },
};

// Shown in place of the Pirento One and Vault dashboards until the person's Bharat ID is issued.
export const bharatIdGate = {
  title: 'Your Bharat ID / comes first.',
  intro: (name) => `${name} opens once your Bharat ID is issued.`,
  status: {
    none: 'You have not started an application yet. It takes seven short steps, a video KYC and an Aadhaar eSign on Digio.',
    draft: 'Your application is saved as a draft. Finish the steps and submit it.',
    submitted: 'Your application is with our team for review. This opens as soon as your ID is issued.',
    rejected: 'Your application needs changes. Open it to see what to fix, then submit it again.',
    suspended: 'Your Bharat ID is suspended, so this stays closed until our team restores it.',
  },
  button: {
    none: 'Start my Bharat ID',
    draft: 'Continue my application',
    submitted: 'See my application',
    rejected: 'Fix my application',
    suspended: 'See my Bharat ID',
  },
};

export const appDashboards = {
  ai: {
    hello: 'Ask Pirento AI.',
    intro:
      'It knows every Pirento service and price, and, when you ask, it reads your own orders, wallet, Bharat ID, Pirento Intern and tickets. General information, not legal or tax advice.',
    examples: [
      'I want to start a company with two friends. What do I need?',
      'What is happening with my latest order?',
      'How much is in my wallet?',
      'What is left in my Bharat ID application?',
    ],
    askExamples: {
      default: [
        'What is happening with my latest order?',
        'How much is in my wallet?',
        'Which Pirento service fits me?',
      ],
      legal: ['Which legal service do I need to register a trademark?', 'What is happening with my latest order?'],
      intern: ['What tasks are due for me?', 'How is my programme mark looking?', 'Which track should I take?'],
      'bharat-id': ['What is left in my Bharat ID application?', 'How do I sign in with my Bharat ID?'],
      one: ['How does the Pirento One commission work?', 'How much is in my wallet?'],
    },
    memory: {
      page: 'What Pirento AI / remembers about you.',
      intro:
        'Write a few facts you want it to keep in mind in every chat (your company, your city, how you like answers). Only what you write here is kept; delete any line, or switch memory off, whenever you like.',
      placeholder: 'e.g. My company is Asha Foods Pvt Ltd, in Pune',
    },
    home: {
      everywhere: {
        label: 'Across Pirento',
        title: 'One assistant, / in every product.',
        intro: 'Pirento AI works inside each product, on your own data, and the team always has the last word.',
        items: [
          [
            'legal',
            'Fill the checkout by chatting, review a contract, reply to a notice, ask about your order, read a document in your language.',
          ],
          ['black', 'Explain a client’s tax notice, list their filing dates and add them to your calendar.'],
          ['green', 'A report of your tree sponsorships, and a CSR section for your company.'],
          ['giftox', 'The right gift box for a budget, and the message to go with it.'],
          ['intern', 'Tasks set for you, a tutor in every lesson, mock interviews and a resume draft.'],
          ['bharat-id', 'Help with each step of the application; it never sees what you type.'],
          ['vault', 'Labels for your files from their names, and a reminder before a document expires.'],
          ['one', 'Messages to share your code, and tips on what your referrals buy.'],
        ],
      },
      plans: {
        label: 'Plans',
        title: 'Free every day, / more with a plan.',
        free: 'Free',
        forever: 'For everyone, every day',
        months: (m) => `For ${m} month${m === 1 ? '' : 's'}`,
        perDay: 'messages a day',
        note: 'Plans are paid from your Pirento wallet and can renew themselves if you choose.',
        choose: 'Choose this plan',
        start: 'Start chatting',
      },
    },
    plans: {
      page: 'More messages, / when you need them.',
      label: 'Your allowance',
      title: 'Messages / a day.',
      none: 'No paid plans yet; the free allowance is for everyone.',
      note: 'Paid from your Pirento wallet. A plan adds messages a day for its months; buying the same plan again adds months.',
    },
  },
  intern: {
    hello: 'Learn, prove it, / get the internship.',
    intro:
      'Read the lessons, take a final exam for a certificate anyone can check, join a programme with live classes, tasks and paid work, and apply to internships companies post here.',
    glance: {label: 'At a glance', title: 'Where you / stand.'},
    next: {label: 'Next', title: 'What to / do next.'},
    exams: {
      label: 'Final exams',
      title: 'Pick a track, / take the exam.',
      history: 'Your attempts',
      noHistory: 'No attempts yet.',
    },
    certificates: {
      label: 'Certificates',
      title: 'Proof you / can show.',
      empty: 'No certificates yet. Pass an exam to earn one.',
    },
    openings: {
      label: 'Openings',
      title: 'Work you / can apply for.',
      mine: 'Your applications',
      noMine: 'You have not applied yet.',
    },
    learn: {label: 'Lessons', title: 'Learn a track, / one lesson at a time.'},
    programme: {
      label: 'Programmes',
      title: 'Three months / to a year.',
      monthsLabel: (m) => `${m} months`,
      homeIntro: 'Prices are set by Pirento and paid from your wallet. Exams and their certificates stay free.',
      months: 'months',
      see: 'Join',
      packageLabel: 'Internship programme',
      soon: 'Price coming soon',
      buy: 'Join from my wallet',
      includes: [
        'Lessons, recorded videos and live classes',
        'A daily, weekly and monthly task set for you by AI',
        'Paid work from across Pirento once you are eligible',
        'A final mark, a grade and a certificate',
        'An AI resume draft from your record',
      ],
      note: 'Paid from your Pirento wallet. A Bharat ID is needed to join. Paid work depends on the work available and is paid only once approved; joining does not guarantee income or a job.',
      resumeNote:
        'Written by AI from your profile, certificates and approved work only. Check it before you use it; once a day.',
    },
    tasks: {title: 'Your tasks, / set for you.'},
    classes: {title: 'Live classes / and recordings.'},
    work: {title: 'Real work, / paid on approval.'},
    internships: {label: 'Your applications', title: 'From applied / to certified.'},
    company: {title: 'Hire interns / on Pirento.'},
    applicationStatus: {
      new: 'Applied',
      shortlisted: 'Shortlisted',
      interview: 'Interview',
      offered: 'Offer made',
      accepted: 'Interning',
      completed: 'Completed',
      declined: 'Not selected',
      turned_down: 'Offer declined',
    },
  },
  vault: {
    hello: 'Your vault, / locked.',
    intro:
      'Records, documents and passwords, sealed with AES-256-GCM before they are stored, and opened only with your Bharat ID PIN. Pirento holds the key, so this is not end-to-end encryption.',
    glance: {label: 'At a glance', title: 'What you / keep here.'},
    health: {
      label: 'Password health',
      title: 'Weak or / reused.',
      good: 'Every saved password is strong and used once.',
      weak: 'weak',
      reused: 'reused',
      note: 'Checked on our server; a password is never sent to your browser just to be checked.',
    },
    files: {label: 'Files', title: 'Documents, / encrypted.'},
    passwords: {label: 'Passwords', title: 'Saved / passwords.'},
  },
  capital: {
    sections: {
      overview: {
        title: 'Your credit, / on your Bharat ID.',
        intro:
          'Your Pirento credit score and risk stage, the limit that grows as you repay on time, and your next bill.',
      },
      approvals: {
        title: 'Waiting for / your yes.',
        intro:
          'Nothing is added to your udhar until you approve it with your Bharat ID: your PIN and date of birth, or an Aadhaar OTP for big amounts.',
      },
      bills: {
        title: 'Bills, / signed and paid.',
        intro: 'Each month a shop’s entries become one bill. Sign it, then it is cut on the due date.',
      },
      p2p: {
        title: 'Udhar between / people you know.',
        intro:
          'Give udhar to a friend or relative. No interest; both of you approve, and it is repaid on the date you set.',
      },
      shops: {title: 'Shops you / buy from.', intro: 'Shops you joined by reading out the OTP they sent you.'},
      insurance: {
        title: 'Credit insurance, / bought here.',
        intro: 'Every borrower keeps active cover, bought through Pirento Capital from our insurance partner.',
      },
      agreement: {
        title: 'One agreement / a year.',
        intro: 'Signed once with Aadhaar eSign on an e-stamp. It sets your limit and runs 12 months.',
      },
      autopay: {
        title: 'Never miss / a due date.',
        intro: 'Your wallet pays first. Bank auto-pay covers a bill when the wallet is short.',
      },
    },
    off: 'Udhar, bills and P2P are not open on Pirento Capital yet. You can see your credit profile now.',
    offAsk: 'Ask us when',
    overview: {
      noId: 'You need an issued Bharat ID before any shop or person can give you udhar.',
      ready: {
        label: 'Get started',
        title: 'Three things / before udhar.',
        steps: [
          {id: 'id', text: 'An issued Bharat ID', to: '/bharat-id/dashboard'},
          {
            id: 'insurance',
            text: 'Credit insurance bought through Pirento Capital',
            to: '/capital/dashboard/insurance',
          },
          {
            id: 'agreement',
            text: 'Your yearly credit agreement, signed with Aadhaar eSign',
            to: '/capital/dashboard/agreement',
          },
        ],
        open: 'Do it',
      },
      suspended: 'Your Bharat ID is suspended by our team. Capital opens again once it is restored.',
      toId: 'Open Bharat ID',
      credit: {
        label: 'Credit',
        title: 'Score, stage / and limit.',
        score: 'Pirento score',
        stage: 'Risk stage',
        limit: 'Limit',
        left: 'Available now',
      },
      unpaid: (amount, no) =>
        `Bill #${no} (${amount}) is unpaid. Everyone who checks your profile sees it until you pay.`,
      repaid: (no) => `Bill #${no} was repaid after a default. Your profile still shows it was late.`,
      why: {
        label: 'Why',
        title: 'What moves / your score.',
        bureau: 'CIBIL and other credit bureau reports',
        note: 'The score is Pirento’s own, worked out from your Bharat ID, wallet and Capital history. It is not a bureau score.',
        next: (stage, name, points) => `${points} points more for stage ${stage}: ${name}.`,
        history: 'Your score over time',
        historyLabel: (h) => `Your score went from ${h[0].score} to ${h.at(-1).score}.`,
      },
      next: {
        label: 'Next',
        title: 'What is / coming up.',
        waiting: (n) => `${n} waiting for your approval`,
        due: (date) => `Due ${date}`,
        open: 'Open',
        none: 'No bill to pay right now.',
      },
      business: 'Run a shop? Give udhar to your customers in',
      businessLink: 'Pirento Capital for Business',
    },
    find: {
      by: 'Find them by',
      send: 'Send them a code',
      sent: (to) => `We sent a 6-digit code to ${to}. Ask them to read it out to you.`,
      code: 'The code they read out',
      verify: 'Verify',
      again: 'Search again',
      why: 'The code proves they are here and agree. You see only masked details, their risk stage and what is safe to give.',
    },
    view: {
      score: 'Pirento score',
      kyc: 'KYC done',
      noKyc: 'KYC not done',
      notLive: 'Their Bharat ID is not live. Do not give udhar on it.',
      basic: 'Basic Bharat ID (video KYC pending)',
      agreement: (until) => (until ? `Agreement in force until ${until}` : 'No credit agreement signed yet'),
      insured: (yes) => (yes ? 'insured' : 'no insurance'),
      safe: 'Safe to give',
      onTime: 'Paid on time',
      late: 'Late or unpaid',
      quoteOk: (amount, stage, name) => `${amount} puts them at stage ${stage}: ${name}.`,
      quoteNo: (left) => `More than is safe. Up to ${left} today.`,
    },
    approvals: {
      approve: 'Approve',
      accept: 'Accept',
      decline: 'Decline',
      esign: 'Accept with Aadhaar eSign',
      notSigned: 'The eSign is not finished yet. Try again once Digio shows it signed.',
      noNote: 'No note',
      shops: {label: 'From shops', title: 'Udhar to / approve.', empty: 'Nothing from a shop waits for you.'},
      p2p: {
        label: 'P2P offers',
        title: 'Udhar offered / to you.',
        empty: 'No P2P offer waits for you.',
        repay: (date) => `repay by ${date}`,
      },
      done: {label: 'Decided', title: 'What you / said.'},
    },
    bills: {
      pay_: {label: 'To pay', title: 'Your / bills.'},
      get: {label: 'To receive', title: 'Paid / to you.'},
      how: (days, esign) =>
        `A shop’s bill is made on the 1st and cut ${days} days later, from your wallet or, if it is short, from your bank. Sign it with your Bharat ID (PIN and date of birth, or an Aadhaar OTP for big bills); bills above ${esign} with Aadhaar eSign on Digio, e-stamped.`,
      empty: 'No bills yet.',
      shop: 'Shop',
      youPay: 'You pay',
      youGet: 'You receive',
      due: (date) => `due ${date}`,
      show: 'See the bill',
      hide: 'Hide',
      sign: 'Sign',
      esign: 'Sign with Aadhaar eSign',
      pay: 'Pay now from wallet',
      payUpi: 'Pay by UPI',
      noUpi: 'Paying by UPI is not set up yet. Add money to your wallet another way.',
      upiClosed: 'The UPI payment was not finished, so the bill is not paid yet.',
      paidNow: 'Paid. Thank you.',
      collecting: 'Your wallet was short, so your bank is being asked to pay.',
      notSigned: 'The eSign is not finished yet.',
      topUp: 'Add money to your wallet',
    },
    p2p: {
      give: {label: 'Give', title: 'Find who / you give to.'},
      list: {label: 'Your P2P', title: 'Lent and / borrowed.', empty: 'No P2P udhar yet.'},
      amount: 'Amount in rupees',
      dueOn: 'Repay by',
      note: 'What it is for (optional)',
      offer: 'Offer udhar',
      offered: 'Offer sent. Nothing moves until they accept.',
      terms:
        'No interest. When they accept, the money goes from your wallet to theirs, and comes back on the date, less Pirento’s fee.',
      lent: 'you lent',
      borrowed: 'you borrowed',
      repay: (date) => `Repay by ${date}`,
      cancel: 'Take back',
    },
    shops: {
      label: 'Shops',
      title: 'Where you / have udhar.',
      empty: 'No shop has joined you yet.',
      since: (date) => `since ${date}`,
    },
    insurance: {
      why: {
        label: 'Why',
        title: 'Cover for / every udhar.',
        body: 'Everyone who takes udhar on Pirento Capital keeps credit insurance bought here, from our insurance partner, for a year at a time. Your udhar in use never goes above your cover, and active cover adds to your score.',
        none: 'You have no active cover, so no shop or person can give you udhar yet.',
      },
      buy: {
        label: 'Buy',
        title: 'Get / covered.',
        off: 'Buying cover through Pirento Capital',
        howMuch: 'Cover in rupees',
        quote: 'See the premium',
        cover: 'Cover for a year',
        premium: 'Premium',
        terms:
          'The premium is paid from your Pirento wallet and the insurer issues the policy on your name. If the insurer turns it down, the premium comes back to your wallet.',
        pay: 'Pay and buy',
        other: 'Another amount',
      },
      bought: 'Your policy is issued.',
      pending: 'Paid. The insurer has not answered yet; it finishes shortly.',
      topUp: 'Add money to your wallet',
      mine: {
        label: 'Your policies',
        title: 'What you / are covered for.',
        empty: 'No policy yet.',
        cover: (cover, until) => `${cover} cover until ${until}`,
        premium: (p) => `premium ${p}`,
        status: {active: 'Active', pending: 'Being issued', failed: 'Not issued'},
      },
    },
    agreement: {
      now: {
        label: 'In force',
        title: 'Your credit / agreement.',
        none: 'You have no agreement in force, so no shop or person can give you udhar yet.',
        no: (n) => `Agreement #${n}`,
        limit: (l) => `limit ${l}`,
        until: (from, to) => `${from} to ${to}`,
      },
      sign: {
        label: 'Sign',
        title: 'Read it, / then sign.',
        renewTitle: 'Sign the / new one.',
        needInsurance: 'Buy your credit insurance first; the agreement names your policy.',
        toInsurance: 'Open Insurance',
        how: (fee) =>
          `Signed once with Aadhaar eSign on an e-stamp, through Digio. It runs 12 months; we remind you 30 days before it ends.${fee ? ` ${fee} for the e-stamp and eSign is taken from your wallet.` : ''}`,
        button: 'Sign with Aadhaar eSign',
      },
      signed: 'Signed. Your agreement is in force.',
      notYet: 'The eSign is not finished yet. Try again once Digio shows it signed.',
      past: {label: 'Before', title: 'Agreements / you signed.'},
    },
    autopay: {
      how: {
        label: 'How',
        title: 'Wallet first, / bank second.',
        body: 'On the due date we take the bill from your Pirento wallet. If it is short and you set up auto-pay, your bank pays it through an eNACH mandate on Digio, up to the limit you set.',
        wallet: 'Add money to your wallet',
      },
      mandate: {
        label: 'Auto-pay',
        title: 'Your bank / mandate.',
        off: 'Bank auto-pay through Digio',
        active: (max) => `Active, up to ${max} a bill.`,
        max: 'Most a single bill may take, in rupees',
        start: 'Set up with my bank',
        check: 'Check again',
      },
      state: {
        active: 'Your bank registered the mandate.',
        requested: 'Your bank has not confirmed yet.',
        failed: 'Your bank did not register it. Try again.',
      },
    },
    shop: {
      find: {label: 'Find', title: 'Find a / customer.'},
      customers: {label: 'Customers', title: 'Who you / give udhar to.', empty: 'Verify a customer above to start.'},
      ledger: {label: 'Ledger', title: 'Every / entry.', empty: 'No entries yet.'},
      settled: {label: 'Settlements', title: 'Monthly / bills.', empty: 'No bills yet. They are made on the 1st.'},
      amount: 'Amount in rupees',
      what: 'What they took (optional)',
      add: 'Add udhar',
      added: 'Added. The customer approves it with their PIN; until then it does not count.',
      addNote:
        'On the 1st, last month’s approved entries become one bill. You are paid when it is collected, less Pirento’s fee.',
      noNote: 'No note',
      cancel: 'Take back',
      due: (date) => `due ${date}`,
      fee: (fee) => `fee ${fee}`,
    },
  },
  one: {
    hello: 'Sell Pirento. / Earn on every sale.',
    intro:
      'Your member code and links for every Pirento product, the clients they bring and what you earn on each sale.',
    sell: {
      title: 'Every product, / one link each.',
      intro:
        'Share a product’s link or QR. Whoever opens it first and signs in stays your client for a year, for every product they buy. Pirento Capital is not sold through Pirento One.',
      rate: (pct) => (pct > 0 ? `${pct}% on this line` : 'No commission on your plan'),
      copy: 'Copy link',
      copied: 'Copied',
      qr: 'QR',
      book: {
        label: 'Book for a client',
        title: 'Book it, / they pay.',
        intro:
          'Pick the service and answer its questions with your client. The order waits in their Pirento account; they pay it themselves. Only for products whose quiz you passed.',
        name: 'Client’s name',
        email: 'Client’s email',
        consent: 'My client agreed to Pirento’s terms and asked me to book this for them.',
        untrained: 'Pass a product’s quiz in Training to book it for clients.',
        submit: (price) => `Book for ${price}`,
        done: (no, email) =>
          `Order #${no} is booked for ${email}. They have an email (and a sign-in link if they are new) to pay for it.`,
        another: 'Book another',
      },
    },
    earnings: {
      title: 'What you / earned.',
      rates: {label: 'Your rates', title: 'What each / line pays.'},
      ratesNote: (level) =>
        `Rates on your plan${level ? `, with the ${level.name} level bonus of ${level.bonusPct}%` : ''}. Commission on an order is paid when it is completed; on a plan or place bought from the wallet, ${SALE_HOLD_DAYS} days after the sale, unless it was refunded. No income is guaranteed.`,
      sales: {label: 'Wallet sales', title: 'Plans and places / your clients bought.', empty: 'None yet.'},
      statement: {label: 'Statement', title: 'Your year, / month by month.', empty: 'Nothing paid in this year.'},
      pan: {
        label: 'PAN for TDS',
        title: 'Your PAN.',
        intro:
          'When TDS applies, it is kept from each commission under section 194H and shows against your PAN in Form 26AS. Without a PAN a higher rate applies.',
        name: 'Name as on PAN',
        number: 'PAN',
        save: 'Save PAN',
        saved: (last4) => `PAN ending ${last4} is on file.`,
      },
      tdsOn: (t) => `TDS is kept at ${t.pct}% with a PAN, ${t.noPanPct}% without.`,
      tdsOff: 'No TDS is being kept right now.',
    },
    training: {
      title: 'Know it / before you sell it.',
      intro:
        'A short quiz for each product, from what its page promises and what a client must hear first. Pass one to book that product for clients.',
      passed: 'Passed',
      check: 'Check answers',
      wrong: 'Not yet. Read the product’s page and try again.',
    },
    link: {label: 'Your link', title: 'Share it / anywhere.'},
    glance: {label: 'At a glance', title: 'What your / link brought.'},
    referrals: {label: 'Referrals', title: 'Orders through / your link.', empty: 'No orders through your link yet.'},
    // The rate comes from the partner's plan (made in admin → Partners); 0 means no commission.
    commission: (plan) =>
      plan?.commissionPct > 0
        ? `On the ${plan.name} plan you earn from ${plan.commissionPct}% of what your clients pay (some lines have their own rate), paid to your Pirento wallet. No income is guaranteed.`
        : 'No commission is being paid on your plan right now. Today this tracks your referrals.',
    plans: {
      label: 'Plans',
      title: 'Free to start, / more with a plan.',
      intro: 'Every member starts on the free plan. A paid plan raises your commission for as long as it runs.',
      rateLabel: 'commission on what your clients pay',
      forever: 'Free, with no end date',
      period: (months) => `for ${months} months`,
      until: (date) => `Runs until ${date}`,
      current: 'Your plan',
      recommended: 'Recommended',
      join: 'Become a member',
      choose: 'Choose this plan',
      buy: (price) => `Buy for ${price}`,
      renew: (price) => `Renew for ${price}`,
      confirm: (name, price) => `${price} will be taken from your Pirento wallet for the ${name} plan. Go ahead?`,
      bought: 'Done. Your new rate applies to orders completed from now on.',
      topUp: 'Add money to your wallet',
      paid: 'Paid from your Pirento wallet. A renewal adds to the time left.',
      empty: 'No plans are on offer yet.',
    },
    certificate: {
      title: 'Your member / certificate.',
      intro: 'Show it to a client who asks who you are. Anyone can check it on Verify by its number or QR.',
      issuer: 'Pirento One',
      heading: 'Member certificate',
      certifies: 'This certifies that',
      line: 'is a member of Pirento One and may share Pirento links and book Pirento services for clients.',
      trained: 'Passed the product training for',
      noTraining: 'No product training passed yet.',
      verify: 'Check this certificate at',
      note: 'A member earns a commission from Pirento on what their clients pay. A member is not Pirento staff and cannot take payment for Pirento; every client pays Pirento directly.',
      print: 'Download as PDF',
      removed: (day, reason) =>
        `Pirento One took you off on ${day}: ${reason} Your certificate shows as no longer valid. Write to support if this is a mistake.`,
      bharatId: 'Your Bharat ID is not live, so the certificate shows as no longer valid until it is.',
      badge: {
        title: 'Badge for your website',
        intro:
          'Paste this where clients see you. It shows whether your certificate holds today and opens it on Verify.',
        copy: 'Copy the code',
        copied: 'Copied',
      },
    },
  },
  'bharat-id': {
    hello: 'One identity, / checked once.',
    intro: 'Seven short steps, a video KYC and an Aadhaar eSign on Digio, then a review by our team.',
    status: {label: 'Status', title: 'Where your / application is.'},
    steps: ['Fill the steps', 'Video KYC on Digio', 'Sign the declaration', 'Submit and review', 'ID issued'],
    card: {label: 'Your ID', title: 'Your Bharat ID / card.'},
    apply: {label: 'Application', title: 'Your details, / step by step.'},
    pin: {
      title: 'Your Bharat ID / PIN.',
      intro:
        'Sign in with your Bharat ID, this PIN and your date of birth, and use it when a business checks it is you.',
    },
    sharing: {
      title: 'Who sees / your details.',
      intro: 'Businesses using Bharat ID ask before they see anything. You decide, and you can stop it later.',
      days: 'Allow for',
      dayOptions: {30: '30 days', 90: '90 days', 365: '1 year'},
      until: (d) => `Until ${d}`,
      notMe: 'This was not me',
      reported: (no) => `Ticket #${no} opened. Our team will look into it.`,
    },
    safety: {
      title: 'Keep your ID / safe.',
      intro:
        'Freeze it at once if your phone is lost, set a new PIN if you forgot it, move it to a new mobile, or download what we keep. The sensitive steps ask for an Aadhaar OTP.',
      freeze: {
        label: 'Freeze',
        title: 'Lost your phone?',
        body: 'Freezing stops signing in with your Bharat ID, sharing, checks by businesses, Pirento One, Vault and Capital, until you open it again with an Aadhaar OTP.',
        button: 'Freeze my Bharat ID',
        confirm: 'Freeze your Bharat ID now? You open it again with an Aadhaar OTP.',
        frozen: (d) => `Frozen since ${d}.`,
        open: 'Open it again with Aadhaar OTP',
      },
      pin: {
        label: 'Forgot PIN',
        title: 'A new PIN',
        body: 'Prove it is you with an Aadhaar OTP, then choose a new 6-digit PIN.',
        start: 'Start Aadhaar OTP',
        new: 'New PIN',
        save: 'Set new PIN',
        done: 'Your new PIN is set.',
      },
      mobile: {
        label: 'Mobile',
        title: 'A new mobile',
        body: 'Your Bharat ID mobile must be the one linked to your Aadhaar. Update it at Aadhaar first, then prove it here with an Aadhaar OTP.',
        new: 'New mobile',
        start: 'Check with Aadhaar OTP',
        done: 'Your mobile is changed.',
      },
      export: {
        label: 'Your data',
        title: 'Everything we keep',
        body: 'Your application, who you shared with and every check by a business, as one file.',
        button: 'Download my data',
      },
      off: 'Aadhaar OTP checks are not switched on yet. Ask support for help.',
      finish: 'Finished the Aadhaar OTP? Continue below.',
    },
    changes: {
      label: 'Changes',
      title: 'Moved, or a / new number?',
      intro: 'Pick what changed and type the new details. Our team checks them, and your ID shows them once approved.',
      note: 'What changed, and why (optional)',
      send: 'Send to our team',
      waiting: (what) => `Your change to ${what.toLowerCase()} is with our team.`,
      sent: (when) => `Sent on ${when}. We email you when it is decided.`,
      takeBack: 'Take it back',
      fixed:
        'Your name, date of birth and documents were checked by the video KYC and eSign, so they cannot be changed here. Ask support if one of them is wrong.',
      approved: 'Changed',
      rejected: 'Not changed',
    },
  },
};

// A service's own page (features/legal/ServicePage.jsx): headings around the catalogue's sections.
// Pirento Vault's dashboard and its two public pages (the "I am here" link and a nominee's release).
export const vaultCopy = {
  unlock: {
    title: 'Confirm it is you',
    body: 'Type your Bharat ID PIN. Your vault stays open for ten minutes, and every action is logged as confirmed.',
    label: 'Bharat ID PIN',
    submit: 'Unlock',
    checking: 'Checking',
    cancel: 'Cancel',
    cancelled: 'Not unlocked',
  },
  records: {
    label: 'Records',
    title: 'Everything / you keep.',
    intro:
      'Accounts, policies, money lent and owed, dreams, a will. Only the title shows in the list; the rest is sealed until you open it with your PIN.',
    add: 'Add a record',
    kind: 'What is it?',
    name: 'Title',
    release: 'Give this to my nominee',
    save: 'Save record',
    open: 'Open',
    close: 'Close',
    edit: 'Edit',
    remove: 'Delete',
    all: 'All',
    empty: 'Nothing here yet. Add your first record.',
  },
  linked: {
    label: 'Linked accounts',
    title: 'Investments / and cover.',
    intro: 'Mutual funds, stocks, ETFs and insurance in one place, sealed like everything else in your vault.',
    connectTitle: 'Fetch them automatically',
    connectBody:
      'Approve once on your Account Aggregator through Digio. Your mutual funds, stocks, ETFs and insurance come in sealed, and again every month.',
    offBody:
      'Your mutual funds, stocks, ETFs and insurance through Digio, with your consent. Until it is switched on, add them here by hand.',
    connect: 'Link through Digio',
    opening: 'Opening…',
    statuses: {
      pending: 'Waiting for your approval',
      approved: 'Approved, waiting for your providers',
      active: 'Linked',
      rejected: 'You turned it down',
      revoked: 'Consent withdrawn',
      paused: 'Paused in your AA app',
      expired: 'Consent ended',
      failed: 'Could not be set up',
    },
    accounts: (n) => `${n} account${n === 1 ? '' : 's'}`,
    fetched: 'Last fetched',
    asked: 'Asked',
    refresh: 'Check now',
    remove: 'Remove this link',
    removeConfirm:
      'Remove this link and the holdings it fetched? To stop sharing for good, also revoke the consent in your Account Aggregator app.',
  },
  networth: {
    title: 'What you / are worth.',
    intro:
      'Added up from your records, the ones you typed and the ones fetched through Digio, behind your Bharat ID PIN.',
    show: 'Show my net worth',
    net: 'Net worth',
    assets: 'What you own',
    debts: 'What you owe',
    cover: 'Insurance cover',
    coverTag: 'cover, not counted',
    coverNote: 'Cover is paid only on a claim, so it is shown apart and not counted in your net worth.',
    byKind: 'Where it is',
    items: 'Counted records',
    empty:
      'Nothing to add up yet. Add bank balances, investments, money lent or owed in Records, or link your accounts.',
    note: 'Only records with an amount are counted, at the value you or your provider gave. It is not a valuation.',
  },
  will: {
    title: 'Your will, / in one safe place.',
    intro:
      'Draft it, sign it with two witnesses, register it if you choose, and keep the registered copy here for your nominee.',
    steps: [
      ['Draft it', 'Pirento AI writes a first draft from your own words. A lawyer must check it before you sign.'],
      ['Sign it', 'Sign and date every page in front of two witnesses who get nothing under the will; they sign too.'],
      [
        'Register it (optional)',
        'At the Sub-Registrar’s office for your area. Registration is not required by law but makes a will harder to dispute.',
      ],
      ['Keep it here', 'Upload the signed or registered copy and its details. Choose whether it goes to your nominee.'],
    ],
    draft: 'Draft with Pirento AI',
    details: 'Will details',
    files: 'Will documents',
    legal:
      'Pirento does not make a will valid. Its validity depends on how it is signed and witnessed and on the law that applies to you.',
  },
  legacy: {
    label: 'Nominee and legacy',
    title: 'If something / happens to you.',
    intro:
      'Choose what goes to your nominee. We release it only after our team has spoken to your nominee and checked a death certificate.',
    how: [
      [
        'You choose',
        'Mark the records, passwords and documents that should go to your nominee. The rest is never released.',
      ],
      [
        'We check in',
        'Any visit to your vault tells us you are well. After three quiet months we remind you in the 4th, 5th and 6th month by email, SMS and WhatsApp (if you opted in), and ask your trusted contacts too.',
      ],
      ['We call', 'If no reminder is answered, our team calls your nominee, and your emergency contact if needed.'],
      [
        'We verify',
        'Our team checks the death certificate with the body that issued it through API Setu, and Pirento AI checks the name on it is yours. Bodies not on API Setu are checked against the original.',
      ],
      [
        'We release',
        'Each nominee gets a link on their mobile, proves it with a code, and sees only what you chose for them, with their share, your messages and how to claim.',
      ],
      ['We help claim', 'Our team helps your nominee claim each insurance policy you released.'],
    ],
    on: 'Turn on my legacy plan',
    off: 'Turn off',
    consent:
      'I agree that the items I mark go to my nominee named in my Bharat ID, after Pirento has verified my death as described here.',
    status: 'Status',
    lastSeen: 'Last seen',
    reminders: 'Reminders sent',
    nominee: 'Nominee',
    emergency: 'Emergency contact',
    fromId: 'From your Bharat ID. To change them, ask for a change in your Bharat ID dashboard.',
    releasing: (n) => {
      const of = (k, one, many) => `${n[k]} ${n[k] === 1 ? one : many}`;
      return `${of('records', 'record', 'records')}, ${of('credentials', 'password', 'passwords')} and ${of('files', 'document', 'documents')} will go to your nominee.`;
    },
    none: 'Not on yet.',
    alive: 'I am here',
    log: 'Every action',
    intact: 'The log is whole: no entry has been changed or removed.',
    broken: 'An entry in the log does not match. Contact support.',
    legal:
      'Every action is confirmed with your Bharat ID PIN and kept in a log whose entries are chained by hash, so a change shows. This record is not a will: a will must be made the way the law asks. Keep the original safe and note in a Will record where it is.',
    // The same stages as the team's desk names them.
    staffStages: {
      active: 'Active',
      reminding: 'Reminders sent',
      'call-nominee': 'Call the nominee',
      'nominee-reached': 'Nominee reached',
      verified: 'Certificate verified',
      released: 'Released',
      closed: 'Closed',
    },
    stages: {
      active: 'Active: we see you',
      reminding: 'Reminders sent',
      'call-nominee': 'Our team will call your nominee',
      'nominee-reached': 'Our team has spoken to your nominee',
      verified: 'Death certificate verified',
      released: 'Released to your nominee',
      closed: 'Closed',
    },
  },
  alive: {
    title: 'Thank you. / We know you are well.',
    body: 'Your legacy plan is active again. Nothing has been released.',
    failed: 'This link has been used or is no longer needed. Open your vault to check your plan.',
    checking: 'Telling your vault you are here…',
  },
  vouch: {
    title: 'Thank you. / We will tell them.',
    body: 'Their vault plan is active again and nothing has been released. They will see that you answered.',
    failed: 'This link has been used or is no longer needed.',
    checking: 'Telling the vault they are well…',
  },
  scan: {
    button: 'Fill from a photo or PDF',
    reading: 'Pirento AI is reading it…',
    note: 'Pirento AI reads it once to fill the form; the file is not kept. Check every field before you save.',
    tooBig: 'Choose a photo or PDF under 5 MB.',
  },
  gaps: {
    check: 'Check nominees with banks and insurers',
    none: (n) => `All ${n} accounts and policies checked have a nominee written down.`,
    found: (n) => `${n} ${n === 1 ? 'account or policy has' : 'accounts and policies have'} no nominee written down:`,
    why: 'Without a nominee with the bank, insurer or fund, your family may need a succession certificate to claim. Ask them to add one, then note it in the record.',
  },
  split: {
    open: 'Split between nominees',
    title: 'Who gets it',
    bharat: (name) => `${name || 'Bharat ID nominee'} (Bharat ID)`,
    total: (n) => `${n} of 100`,
    save: 'Save split',
    clear: 'All to my Bharat ID nominee',
    none: 'Add nominees under Nominee and legacy to split items.',
  },
  people: {
    label: 'Nominees and trusted contacts',
    intro:
      'Add more nominees beyond your Bharat ID one, with a backup for each, and trusted contacts we ask whether you are well if you stop answering reminders.',
    add: 'Add a person',
    role: {nominee: 'Nominee', trusted: 'Trusted contact'},
    name: 'Full name (English letters)',
    relation: 'Relation',
    mobile: 'Mobile',
    backup: 'Backup for (takes their items if they cannot)',
    noBackup: 'Not a backup',
    save: 'Save',
    remove: 'Remove',
    inform: 'Tell them by SMS',
    informed: (d) => `Told on ${d}`,
    limit: (n, t) => `Up to ${n} nominees and ${t} trusted contact on your plan.`,
  },
  messages: {
    label: 'Messages for your nominees',
    intro:
      'A letter, or a video or voice note already in your Documents, opened only by the nominee you choose and only after release. It is not a will.',
    to: 'For',
    all: 'Every nominee',
    title: 'Title',
    body: 'Message',
    file: 'Attach a file from your vault (optional)',
    noFile: 'No file',
    add: 'Save message',
    open: 'Read',
    remove: 'Delete',
    empty: 'No messages yet.',
  },
  calendar: {
    title: 'Dates that / matter.',
    intro:
      'Renewals, dues and expiries from your records and documents. We remind you 30 and 7 days before, by email and WhatsApp if you opted in.',
    empty: 'No dates ahead. Add a renewal or due date to a record, or an expiry to a document.',
    open: 'Open',
  },
  papers: {
    title: 'Everything from / Pirento, here.',
    intro:
      'Your certificates and finished papers from every Pirento product, in one list. Each opens where it lives; nothing is copied.',
    empty: 'Nothing yet. Certificates and papers from Green, Intern, Pirento One, Legal and Black show here.',
    missing: 'Some products did not answer just now, so this list may be short. Look again in a minute.',
    open: 'Open',
    check: 'Check',
  },
  family: {
    title: 'Share with / family now.',
    intro:
      'Let a family member read chosen records and documents in their own vault, with their own Bharat ID PIN. No passwords are shared this way, and you can stop it any time.',
    bharatId: 'Their Bharat ID number',
    item: 'What to share',
    share: 'Share',
    mine: 'What you share',
    withMe: 'Shared with you',
    show: 'Show what is shared with me',
    from: (n) => `From ${n}`,
    stop: 'Stop sharing',
    empty: 'Nothing shared.',
    download: 'Download',
  },
  plans: {
    title: 'More room, / more people.',
    intro: 'Paid from your Pirento wallet. A plan adds room, nominees and family members for its months.',
    current: 'Your vault now',
    free: 'Free',
    until: (d) => `Until ${d}`,
    room: (mb) => `${mb >= 1024 ? `${Math.round(mb / 1024)} GB` : `${mb} MB`} of room`,
    people: (n, f) => `${n} nominees · ${f} family members`,
    months: (n) => `${n} month${n === 1 ? '' : 's'}`,
    buy: (price) => `Buy for ${price}`,
    none: 'No plans on offer yet.',
  },
  security: {
    title: 'Keep it / yours.',
    intro:
      'Showing a password, downloading a document and changing who gets what ask for your PIN again. Lock everywhere ends every open unlock at once.',
    kit: 'Emergency kit',
    kitBody: 'A printable page for your family: what you keep where and who to call. No numbers or passwords.',
    kitButton: 'Download emergency kit',
    devices: 'Browsers that opened your vault',
    since: (d) => `First seen ${d}`,
    lock: 'Lock everywhere',
    locked: 'Done. Every browser needs your PIN again.',
  },
  help: {
    will: 'Want a lawyer to draft or check it? Book Drafting on Pirento Legal.',
    willLink: 'Open Drafting',
    claim: 'Stuck with a claim? A lawyer on Pirento Legal can help.',
    claimLink: 'Talk to a lawyer',
  },
  release: {
    title: 'What was / left for you.',
    intro:
      'Someone named you as their nominee in Pirento Vault. To open what they left, we send a code to your mobile.',
    send: 'Send the code',
    code: '6-digit code',
    open: 'Open',
    print: 'Save as PDF',
    from: 'From',
    certificate: 'Death certificate',
    records: 'Records',
    passwords: 'Passwords',
    files: 'Documents',
    download: 'Download',
    note: 'This page shows only what the owner chose to give you. Pirento verified the death certificate before releasing it. Keep these details private.',
    share: (n) => `Your share: ${n}%`,
    messages: 'Messages for you',
    guide: 'How to claim',
    papers: 'Papers usually asked for',
    guideNote: 'Every provider has its own form; ask them for it. This is general guidance, not legal advice.',
  },
};

// The verify page's line for a card scanned with its signed QR.
// The public status page (/status): each part of Pirento up or down, from the gateway's health checks.
/** /start-business: the steps to open a business, across Pirento; facts on each service page, prices from the catalogue. */
export const startBusiness = {
  label: 'Start a business',
  title: 'Start your business, / one step at a time.',
  hl: 'one step',
  intro:
    'The usual steps to open a small business in India, in order, each one a Pirento service. Signed in, each step shows how far you are.',
  progress: (done, of) => `${done} of ${of} steps done`,
  signIn: 'Sign in to see your progress',
  state: {done: 'Done', started: 'Under way', todo: 'To do'},
  optional: 'If you need it',
  open: 'Open',
  // Plain facts only: what each step is, never a promise of how long the government takes.
  steps: {
    'bharat-id': {
      title: 'Get your Bharat ID',
      line: 'One checked identity for every Pirento service; Pirento One, Vault and Capital open with it.',
    },
    register: {
      title: 'Choose and register your business',
      line: 'Sole proprietorship, partnership, LLP or private limited company: compare them side by side, then register one.',
    },
    gst: {
      title: 'GST registration',
      line: 'Needed once your turnover passes the limit, or to sell across states or on marketplaces.',
    },
    udyam: {
      title: 'Udyam (MSME) registration',
      line: 'The government’s record of a small business, asked for by many schemes and loans.',
    },
    trademark: {
      title: 'Protect your brand name',
      line: 'File a trademark for your name or logo, after a search.',
    },
    accounts: {
      title: 'Set up your accounts with a CA',
      line: 'Talk to a chartered accountant about books, GST returns and income tax from the first month.',
    },
    capital: {
      title: 'Give udhar with Pirento Capital for Business',
      line: 'Once you sell, see a customer’s risk before giving udhar and get paid each month.',
    },
  },
  note: 'Each step is its own order with its own price. Pirento does not decide what the government approves or how fast.',
};

// /grievance: a complaint to the grievance officer. The officer's name and contact come from admin (catalog
// settings); the times from GRIEVANCE in @pirento/shared.
export const grievancePage = {
  label: 'Grievance officer',
  title: 'Not happy with / how we handled it?',
  intro:
    'If support did not solve it, write to our grievance officer. Every complaint gets a number, an acknowledgement and a written answer.',
  times: (ack, days) => `We acknowledge within ${ack} hours and answer within ${days} days.`,
  officer: 'Grievance officer',
  noOfficer: 'The officer’s name and contact will be shown here. Until then, this form reaches the same desk.',
  supportFirst: 'For a new question, the support desk is faster.',
  fields: {
    name: 'Your name',
    email: 'Email for the answer',
    phone: 'Mobile (optional)',
    topic: 'What it is about',
    ref: 'Order, ticket or Bharat ID number (optional)',
    text: 'What happened, and what you would like us to do',
  },
  send: 'Send to the grievance officer',
  sent: (no) => `Received. Your grievance number is #${no}. The answer comes to your email.`,
};

export const statusPage = {
  label: 'Status',
  title: 'Is Pirento / working?',
  intro: 'Each part of Pirento, checked every half minute. If something is down, the team already knows.',
  allUp: 'Everything is working.',
  someDown: (n) => `${n} part${n === 1 ? ' is' : 's are'} not answering. The team is on it.`,
  checked: (time) => `Checked at ${time}`,
  failed: 'The status check itself did not answer. Try again in a minute.',
  up: 'Working',
  down: 'Not answering',
  names: {
    auth: 'Sign-in and notifications',
    wallet: 'Wallet and payments',
    catalog: 'Services and prices',
    orders: 'Orders, Legal, Giftox and Pirento One',
    identity: 'Bharat ID',
    learning: 'Pirento Intern',
    vault: 'Pirento Vault',
    support: 'Support and WhatsApp',
    ai: 'Pirento AI',
    green: 'Pirento Green market',
    capital: 'Pirento Capital',
    black: 'Pirento Black',
  },
};

export const verifyCopy = {
  qrOk: (made, status) =>
    `This card's QR was signed by Pirento on ${made}. ${status === 'live' ? 'The ID is live today.' : `The ID is ${status} today.`} Apps can check the signature offline with Pirento's public key.`,
  qrOther: 'This QR belongs to a different Bharat ID than the number above.',
};

// Pirento Intern's growth: progress (points, streak, badges, leaderboard), the profile (portfolio, referral, college,
// talent pool), the mentor, job alerts, lesson questions, internship extras and the college desk.
export const internGrowth = {
  progress: {
    title: 'Show up, / move up.',
    intro:
      'Points for every lesson, task, class, exam and paid work. Keep a streak going, earn badges, and see your track’s leaderboard.',
    points: 'Points',
    streak: 'Day streak',
    best: 'Best streak',
    badges: 'Badges',
    noBadges: 'Finish a lesson to earn your first badge.',
    board: 'Leaderboard',
    boardTrack: 'Track (leave empty for all)',
    boardNote: 'Interns on the programme now, by points; first names and initials only. Recounted every 10 minutes.',
    you: 'You',
  },
  profile: {
    title: 'Be seen / for your work.',
    intro:
      'A public page with your certificates and paid work, a code to bring friends, your college, and whether companies may find you.',
    portfolio: 'Portfolio',
    handle: 'Your page name (pirento.com/intern/u/…)',
    public: 'Show my page to anyone with the link',
    fullName: 'Name on the page',
    headline: 'Headline',
    about: 'About you',
    skills: 'Skills (comma separated)',
    projects: 'Projects',
    projectTitle: 'Title',
    projectLink: 'Link',
    addProject: 'Add a project',
    save: 'Save',
    open: 'Open my page',
    referral: 'Bring a friend',
    referralBody: (credit) =>
      credit
        ? `Your friend enters your code when they buy a programme place; you both get ${credit} in your wallets.`
        : 'Share your code; referral credit is off for now.',
    friends: (n) => `${n} friend${n === 1 ? '' : 's'} joined with your code.`,
    college: 'Your college',
    collegeBody: 'Join your college with its code so its placement team can follow your progress. Leave any time.',
    code: 'College code',
    rollNo: 'Roll number (optional)',
    join: 'Join',
    leave: 'Leave',
    talent: 'Let companies find me',
    talentBody:
      'Approved companies see your first name, track, mark, certificates and page, and can invite you to apply. Never your email, phone or resume.',
  },
  linkedIn: 'Add to LinkedIn',
  referralCode: 'A friend’s code (optional)',
  page: {certificates: 'Certificates', work: 'Work', paidWork: (source, day) => `paid work for ${source}, ${day}`},
  mentor: {
    label: 'Your mentor',
    none: 'No mentor yet. Our team assigns one during your programme.',
    next: 'Check-ins',
    notes: 'Notes',
    join: 'Join',
  },
  alerts: {
    title: 'Job alerts',
    intro: 'Told on email and WhatsApp when an opening that fits opens. Up to three.',
    track: 'Track',
    mode: 'Where',
    kind: 'Kind',
    keyword: 'Keyword',
    any: 'Any',
    add: 'Save alert',
    remove: 'Remove',
  },
  questions: {
    title: 'Questions',
    ask: 'Ask about this lesson',
    send: 'Ask',
    waiting: 'Our team will answer this.',
    byAi: 'Answered by Pirento AI from this lesson',
    byTeam: 'Answered by our team',
  },
  internship: {
    offerLetter: 'Offer letter',
    sign: 'Sign the offer letter with Aadhaar eSign',
    check: 'Check signature',
    signed: 'Signed',
    download: 'Download',
    experience: 'Download experience letter',
    reports: 'Weekly reports',
    week: 'Week',
    report: 'What you did this week',
    sendReport: 'Send report',
    approve: 'Approve',
    redo: 'Send back',
    rate: 'Rate this internship',
    rateIntern: 'Rate the intern',
    rated: (n) => `Rated ${n} of 5`,
    stipend: 'Pay a stipend',
    month: 'Month',
    amount: 'Amount (₹)',
    pay: 'Pay from my wallet',
    paid: (m, a) => `${m}: ${a}`,
  },
  talent: {
    title: 'Talent pool',
    intro: 'Interns on the programme who chose to be found. Invite one to apply to an open role.',
    track: 'Track',
    invite: 'Invite to apply',
    invited: 'Invited',
    page: 'Portfolio',
    empty: 'No one in the pool for this track yet.',
  },
  college: {
    title: 'Your students, / in one place.',
    intro:
      'For placement teams: ask to join, share your code with students, and follow their exams, certificates, programme and applications.',
    ask: 'Ask to join',
    name: 'College name',
    city: 'City',
    website: 'Website',
    contact: 'Your name',
    phone: 'Mobile',
    waiting: 'Your request is with our team.',
    code: (c) => `Your students join with code ${c}.`,
    students: 'Students',
    empty: 'No students have joined yet.',
  },
};

// Pirento AI's action cards (nothing happens until the person confirms), the weekly note and "Ask your vault".
// Admin → a user → View as customer: the strip over their pages and the button that opens them.
export const viewAs = {
  button: 'View as customer',
  reason: 'Why you are opening their account (kept in the audit trail)',
  about: 'Opens their own pages as they see them for 15 minutes. Nothing can be changed, and the view is audited.',
  viewing: 'You are viewing the account of',
  readOnly: 'Nothing can be changed here.',
  back: 'Back to admin',
};

export const aiActions = {
  label: 'Suggested actions',
  book: (name, price) => `${name} · from ${price}`,
  bookButton: 'Go to checkout',
  alert: (what) => `Save a job alert: ${what}`,
  confirm: 'Confirm',
  freeze: 'Freeze your Bharat ID now. It stops signing in, sharing and checks until you open it with an Aadhaar OTP.',
  freezeSure: 'Freeze your Bharat ID now?',
  freezeButton: 'Freeze my Bharat ID',
  done: 'Done.',
  weekly: {
    title: 'Your week',
    body: 'Every Sunday, a short note from Pirento AI on what is due and what happened across your account: in your bell, by email, and on WhatsApp if you opted in.',
    on: 'Send me my week',
    language: 'Language',
  },
  askChat: (q) => `Ask Pirento AI: “${q}”`,
  vault: {
    title: 'Ask your vault',
    body: 'Ask about your own records, like “When is my LIC renewal?” or “How much cover do I have?”. Opened with your PIN for this one answer and never kept; passwords and account numbers are never sent. Uses one Pirento AI answer.',
    ask: 'Ask',
    from: 'From',
  },
  staff: {
    button: 'Ask Pirento AI',
    note: 'A second pair of eyes; you decide.',
  },
};

// Pirento Legal's home: the price rail and the service page's bar on a phone.
export const legalCopy = {
  popular: 'Asked for most',
  seeAll: (n, area) => `All ${n} in ${area}`,
  swipe: 'Swipe for more',
  prev: 'Earlier services',
  next: 'More services',
  usually: (t) => `Usually ${t}`,
  bar: 'See packages',
  jump: 'Jump to a category',
  results: (n) => `${n} ${n === 1 ? 'service' : 'services'} found`,
  clear: 'Clear search',
  showAll: (n) => `Show all ${n}`,
};

// Pirento Legal's home page: plain-language headings and the words of its own sections (facts in legalHome.js).
export const legalHome = {
  hero: {
    title: 'Company, GST, trademark, notices. / Done for you.',
    quote: (q) => `“${q}”`,
    reach: (hours, phone) => `We answer ${hours} · WhatsApp ${phone}`,
  },
  // The shared home sections, worded for Legal.
  // The features section's own line, so it does not repeat the hero's.
  intros: {
    features:
      'Fixed-price registrations, filings and notices done by our team. Court work and advice start with a paid consultation.',
  },
  titles: {
    features: 'What our team / handles.',
    who: 'Who comes / to us.',
    how: 'Four steps, / start to finish.',
    faq: 'Asked before / every order.',
  },
  compare: {
    label: 'Business types',
    title: 'Which registration / suits you?',
    intro: 'The general rules for each kind of business in India. Your CA or our expert confirms them for your case.',
    rows: [
      ['owners', 'Who you need'],
      ['liability', 'If the business owes money'],
      ['entity', 'Separate legal person'],
      ['filings', 'Every year'],
    ],
    price: 'Our price from',
    time: 'Usually takes',
    open: 'See this service',
    swipe: (n) => `Swipe sideways to compare all ${n}`,
  },
  documents: {
    label: 'Documents',
    title: 'What to keep / ready.',
    intro: 'The papers our team asks for first. Each service page has the full list.',
    slugs: [
      'private-limited-company',
      'gst-registration',
      'trademark-registration',
      'llp-registration',
      'fssai',
      'udyam-msme',
    ],
    more: (n) => `${n} more on the service page`,
  },
  calendar: {
    label: 'Due dates',
    title: 'Coming up / in the next 60 days.',
    intro:
      'Statutory due dates for GST, TDS, PF, income tax and company filings. The government sometimes extends them; we tell you when it does.',
    monthly: 'Every month',
    yearly: 'Once a year',
    file: 'Get it filed',
  },
  directory: {
    label: 'Every service',
    title: 'All our services, / by category.',
    intro: (n, c) => `${n} services in ${c} categories, each with its price and usual time.`,
    consult: 'Quote after a call',
    showAll: (n) => `Show all ${n}`,
  },
  office: {
    label: 'The company',
    title: 'Who you are / dealing with.',
    hours: 'Hours',
    whatsapp: 'WhatsApp',
    email: 'Email',
    company: 'Company',
    cin: 'CIN',
    gstin: 'GSTIN',
    checked: (d) => `Facts on this page last checked on ${d}.`,
  },
};

export const servicePageCopy = {
  from: 'From',
  choose: 'See the packages',
  ask: 'Ask a question first',
  quote: 'Request a quote',
  recommended: 'Recommended',
  buy: (name) => `Buy ${name}`,
  buyOne: 'Buy now',
  book: 'Book a consultation',
  packages: {
    label: 'Packages',
    title: 'Pick what / you need.',
    intro: 'The price is fixed before you pay. You can buy without an account; we make one with your mobile.',
  },
  overview: {label: 'Overview', title: 'What it is.'},
  whoFor: 'Who it is for',
  ready: {
    label: 'What you get',
    title: 'Included, and / what to keep ready.',
    included: 'Included',
    notIncluded: 'Confirmed separately',
    documents: 'Documents needed',
    ai: 'What should I have ready for my case? (Pirento AI)',
  },
  how: {label: 'How it works', title: 'Step by / step.'},
  plan: {
    label: 'Plan ahead',
    title: 'What to / expect.',
    timeline: 'What affects the timeline',
    mistakes: 'Common mistakes to avoid',
  },
  costs: {label: 'Understand the cost', title: 'Read the fee / part by part.'},
  deliverables: {label: 'At the end', title: 'What you / receive.'},
  benefits: {label: 'Why do it', title: 'What it / gives you.'},
  faq: {label: 'Questions', title: 'Before you / buy.'},
  related: {label: 'Related', title: 'Often bought / alongside.'},
  // The jump links under the hero, one per section the page shows.
  guide: {
    label: 'Step by step',
    title: 'Explore the complete guide',
    chips: {
      packages: 'Packages',
      overview: 'Overview',
      ready: 'Scope & documents',
      how: 'Process',
      plan: 'Timeline',
      costs: 'Costs',
      deliverables: 'What you get',
      benefits: 'Benefits',
      faq: 'FAQs',
    },
  },
  // The caption under each section's picture, unless admin writes its own.
  art: {
    overview: 'One clear start, with every paper in its place.',
    ready: 'Agree the scope before the work begins.',
    how: 'Every stage has an input and a review point.',
    plan: 'Know what can move the dates.',
    costs: 'Every part of the fee, before you pay.',
    deliverables: 'What you keep at the end.',
    benefits: 'What it gives you as you grow.',
    faq: 'Ask before you buy.',
  },
};

// Pictures that explain a process outside the product and service pages: the Pirento home and Verify.
export const processArt = {
  how: {scene: 'ecosystem', caption: 'One account in the middle; every product around it.'},
  faq: {scene: 'chat', caption: 'Ask before you begin; the answers are below.'},
  pillars: {scene: 'lock', caption: 'One sign-in, one wallet and one identity, kept safe.'},
  catalogue: {scene: 'document', caption: 'Every service lists its price, papers and steps before you start.'},
  business: {scene: 'id', caption: 'A business checks a holder only with the holder’s consent.'},
  support: {scene: 'helpdesk', caption: 'One desk for every product; replies come back here and by email.'},
  company: {scene: 'network', caption: 'The roles this company has open on Pirento Intern.'},
  notFound: {scene: 'search', caption: 'We looked, but this address leads nowhere.'},
  verify: {scene: 'certificate', caption: 'Check any Pirento code against our records in a second.'},
};

// Checkout for someone not signed in (features/orders/GuestDetails.jsx).
export const checkoutGuest = {
  label: 'Your details',
  title: 'Buy without an account.',
  intro:
    'We send a code to your mobile to check it is yours, then make your Pirento account, so you can follow your order and sign in later with your mobile.',
  name: 'Full name',
  email: 'Email',
  terms: 'I have read and accept the',
  termsLink: 'Terms and Conditions',
  send: 'Send code',
  verify: 'Verify and continue',
  wait: 'Please wait',
  change: 'Change details',
  sentTo: (to) => `We sent a 6-digit code to ${to}.`,
  dev: (code) => `Test mode: your code is ${code}.`,
  haveAccount: 'I already have an account',
};

// The printable payment receipt for a paid order (features/orders/ReceiptPage.jsx).
// Notifications (features/notices/): what a person receives, where, and the history of what was sent.
export const noticesCopy = {
  title: 'Notifications',
  intro: 'Choose where Pirento reaches you, product by product. Everything also stays here and in the bell.',
  channels: {
    dashboard: ['Dashboard', 'The bell in every dashboard, and the history below. Always on.'],
    email: ['Email', 'To the email you sign in with.'],
    sms: ['SMS', 'Short texts to the mobile on your account.'],
    whatsapp: ['WhatsApp', 'From Pirento’s WhatsApp number. Needs your yes, and you can type STOP any time.'],
  },
  important:
    'Notices about money, your Bharat ID and your vault’s safety always come by email and SMS, whatever you choose here.',
  noMobile: 'Add a mobile number to your account first, to get SMS and WhatsApp.',
  products: 'Products to keep quiet',
  productsNote: 'Muted products still show in the bell; they skip email, SMS and WhatsApp.',
  save: 'Save choices',
  saved: 'Saved.',
  history: 'Everything we sent you',
  empty: 'Nothing yet.',
  more: 'Show older',
  browser: {
    label: 'This device',
    push: 'Browser notifications',
    states: {
      on: 'On: this browser shows a short alert when a new notice lands in your bell.',
      available: 'Off. Turn on to get a short alert on this browser when a new notice lands in your bell.',
      denied: 'Blocked in this browser’s settings. Allow notifications for Pirento there, then come back.',
      off: 'Not available yet: our team has not switched browser notifications on.',
      unsupported:
        'This browser cannot show Pirento’s notifications. Install Pirento as an app, or use another browser.',
    },
    denied: 'Notifications are blocked for Pirento in this browser’s settings.',
    install: 'Install Pirento as an app',
    note: 'The alert only says a notice arrived; what it says stays in your bell, so nothing private passes through the browser’s push service.',
  },
};

// Pirento on WhatsApp (features/notices/WhatsAppPanel.jsx). The menu itself is WA_MENU (shared).
export const whatsappCopy = {
  title: 'Pirento on WhatsApp',
  intro:
    'Ask about your orders, parcels, invoices, tickets, wallet and Bharat ID on WhatsApp. Pirento AI answers at once; a person takes over whenever you ask.',
  open: 'Open WhatsApp',
  scan: 'Scan to chat on your phone',
  can: 'What you can do there',
  linked: (phone) =>
    `Your account’s mobile ${phone} is linked: the bot can read your own account when you write from it.`,
  notLinked: 'Add your mobile number to your account, then write from that number, so the bot knows it is you.',
  notices: 'Notices on WhatsApp',
  noticesOn: 'On: order, parcel and ticket updates come to you on WhatsApp.',
  noticesOff: 'Off. Turn them on in Notifications, or type START in the chat.',
  privacy:
    'The bot only reads your own account, and only when you write from your account’s mobile. It never asks for your PIN, passwords or OTPs; never share them in a chat.',
  firstMessage: 'Hi',
};

// Invoices (features/orders/InvoiceDoc.jsx, admin → Invoices, the account's billing details).
/** Account → Family: invite by mobile; a member shares only their name, masked mobile and Bharat ID status. */
export const familyCopy = {
  title: 'Family',
  intro: (r) =>
    `Invite up to ${r.maxMembers} people by the mobile on their Pirento account. Once they accept you see whether their Bharat ID is issued and can send them wallet money (up to ₹${r.maxSendRupees.toLocaleString('en-IN')} at a time). Nothing else of their account is shared.`,
  phone: 'Their mobile',
  relation: 'Who they are to you (optional)',
  invite: 'Invite',
  invited: 'Invitation sent.',
  none: 'No one in your family list yet.',
  asked: (name) => `${name} asked you to join their family`,
  accept: 'Accept',
  decline: 'Turn down',
  remove: 'Remove',
  leave: 'Leave',
  waiting: 'Waiting for them to accept',
  bharatId: {true: 'Bharat ID issued', false: 'No Bharat ID yet', null: 'Bharat ID status unknown'},
  send: 'Send money',
  amount: 'Amount (₹)',
  sent: (rupees, name) => `₹${rupees} sent to ${name}.`,
  confirm: (rupees, name) => `Send ₹${rupees} from your wallet to ${name}?`,
  inFamilyOf: (name) => `In ${name}'s family`,
};

export const invoiceCopy = {
  taxTitle: 'Tax invoice',
  plainTitle: 'Invoice',
  from: 'Sold by',
  to: 'Bill to',
  shipTo: 'Ship to',
  code: 'code',
  order: 'Order',
  ref: 'Reference',
  place: 'Place of supply',
  paid: 'Paid',
  shipment: 'Shipment',
  item: 'Description',
  qty: 'Qty',
  amount: 'Amount',
  discount: 'Discount',
  taxable: 'Taxable value',
  total: 'Total',
  included: 'GST is included in the price paid.',
  cancelled: 'Cancelled',
  creditNote: 'Credit note',
  taxNote: 'This is a computer-made invoice for a payment received on Pirento.',
  plainNote:
    'This invoice confirms a payment made on Pirento. It is not a GST tax invoice: Pirento had not set the tax details for this product when it was issued.',
  billing: {
    title: 'Billing details',
    intro:
      'For invoices from now on: a business name and GSTIN to claim input tax credit, and the address and state to bill. All optional.',
    name: 'Name on invoices',
    gstin: 'GSTIN',
    address: 'Billing address',
    state: 'State',
    save: 'Save billing details',
    saved: 'Saved. Your next invoices use these details.',
  },
};

// Admin → Shipments: the label and invoice print, and the settings tab.
export const shippingCopy = {
  back: 'Back to shipments',
  print: 'Print or save as PDF',
  printTitle: 'Labels and invoices',
  printPages: (n) => `Print ${n} page${n === 1 ? '' : 's'}`,
  format: 'Paper',
  formats: {thermal: '4 × 6 in · thermal label printer', a4: 'A4 · office printer'},
  include: 'Print',
  kinds: {label: 'Shipping labels', invoice: 'Invoices', card: 'Gift cards'},
  card: {
    title: 'A gift for you',
    dear: (name) => `Dear ${name},`,
    from: (name) => `From ${name}`,
    inside: 'Inside',
    trees: (n, cert) =>
      `${n === 1 ? 'A tree is' : `${n} trees are`} being planted in your name with Pirento Green. Check certificate ${cert} at pirento.com/verify.`,
    tip: 'The gift card goes inside the box; the invoice goes in the courier pouch outside.',
  },
  parcels: (n) => `${n} parcel${n === 1 ? '' : 's'}`,
  thermalTip:
    'In the print window choose your label printer, paper 4 × 6 in (100 × 150 mm), margins none, scale 100%. Each label and each invoice prints on its own sheet.',
  a4Tip:
    'Each label prints on its own A4 page in a 4 × 6 in box to cut out; each invoice on its own page. Set margins to none and scale to 100%.',
  cutHere: 'Cut along the dashed line and stick the label flat on the largest side of the box.',
  prepaid: 'PREPAID',
  box: 'Box',
  contents: 'Contents',
  order: 'Order',
  parcel: 'Parcel',
  invoiceNo: 'Invoice',
  scanOrder: 'Scan for the order',
  scanParcel: 'Parcel details',
  priority: 'Domestic Priority',
  to: 'Deliver to',
  from: 'From (return to)',
  noAwb: 'Not booked yet: no waybill',
  weight: 'Weight',
  pieces: 'Pieces',
  value: 'Declared value',
  invoice: 'Packing slip and invoice',
  billedTo: 'Ordered by',
  shipTo: 'Shipped to',
  paidOn: 'Paid on',
  method: 'Paid by',
  item: 'Item',
  qty: 'Qty',
  amount: 'Amount',
  discount: 'Discount',
  total: 'Total paid',
  awb: 'Blue Dart waybill',
  tabs: {parcels: 'Parcels', settings: 'Settings'},
  settings: {
    auto: 'Ship paid orders by themselves',
    autoNote:
      'A paid Giftox order makes its parcel at once: Pirento AI checks the address, and a clean one is booked with Blue Dart. One with a problem waits here for the team.',
    shipper: 'Pickup address',
    shipperNote: 'Where Blue Dart collects parcels. Left empty, the address set on the server is used.',
    services: 'Each product’s parcel',
    servicesNote:
      'Every Giftox product is listed here from the catalogue by itself. Set its weight and box; a quantity multiplies the weight.',
    sweep: 'Ship waiting orders now',
  },
};

export const receipt = {
  title: 'Payment receipt',
  note: 'This receipt confirms a payment made on Pirento. It is not a GST tax invoice.',
};

// Pirento Green's own sections: the public planting record, the customer's trees and the team's view.
// The record's numbers are counted from paid sponsorships; the market's price is the one the team sets.
export const green = {
  impact: {
    label: 'The record',
    title: 'Counted from / real sponsorships.',
    intro:
      'Trees sponsored and trees our team has recorded as planted, counted live from paid orders. A tree counts as planted only once its site and date are written down.',
    empty: 'No sponsorships yet. The first one starts this record.',
    recent: 'Latest planting records',
  },
  trees: {
    label: 'My trees',
    title: 'Where your / trees went in.',
    intro:
      'Every tree you sponsored, and the planting record our team writes once they are in the ground: the site, the date and the spot on the map.',
    empty: 'No trees sponsored yet.',
    waiting: 'Paid · waiting for its planting record',
  },
  market: {
    label: 'Carbon market',
    title: 'Buy and sell / carbon credits.',
    intro:
      'Trade Pirento Green carbon credits with your Pirento wallet at the price the Pirento Green team sets. Credits are held to 0.01.',
    closed: 'The market is closed just now. Your credits stay in your account.',
    caveat:
      'The price is set by the Pirento Green team, not by an exchange, and it can go down as well as up. Credits are held on Pirento.',
    registry:
      'Pirento Green credits are Pirento’s own units, counted from planted trees. They are not registered on India’s Carbon Credit Trading Scheme, Verra or Gold Standard, and holding them does not make you or your company carbon neutral.',
    trades: 'Your trades',
    noTrades: 'No trades yet.',
  },
  portfolio: {
    label: 'Portfolio',
    title: 'Everything you / hold with us.',
    intro:
      'Trees you invested in are held at what you paid; your carbon credits at today’s price. Donations are shown apart: they are a gift, not a holding.',
    trees: 'Tree investments',
    credits: 'Carbon credits',
    donations: 'Donations',
    byDrive: 'By drive',
  },
  certificate: {
    label: 'Certificates',
    title: 'Download / your certificates.',
    intro:
      'Every planted sponsorship gets a certificate you can download and anyone can check on Verify, by its number or its order number.',
    empty: 'No certificates yet. A certificate is issued once your trees are planted.',
    waiting: 'Certificate once planted',
    invest: {
      title: 'Certificate of tree investment',
      issuer: 'Pirento Green',
      line: 'has invested in the planting of',
      note: 'Planted trees grow carbon credits at the drive’s rate, shown in your Pirento Green portfolio. The credit price can go down as well as up.',
    },
    donate: {
      title: 'Certificate of tree donation',
      issuer: 'Pirento Foundation',
      line: 'has donated the planting of',
      note: 'Thank you for your gift to the planet. Pirento Foundation’s registration is pending, so this certificate is not a tax (80G) receipt.',
    },
    verify: 'Check this certificate at',
  },
  snapshot: {
    label: 'Carbon account',
    title: 'Your credits / at a glance.',
    open: 'Market open',
    closed: 'Market closed',
    links: [
      ['Trade credits', '/green/dashboard/market'],
      ['Claim from your trees', '/green/dashboard/trees'],
      ['Invest in trees', '/green#services'],
      ['Certificates', '/green/dashboard/certificates'],
      ['Donate trees', '/services/green-donate'],
    ],
  },
  widget: {label: 'Carbon credit', cta: 'Open the market', closed: 'Market closed', unpriced: 'Price not set yet'},
  admin: {
    drives: 'By drive',
    waiting: 'Waiting for a planting record',
    waitingIntro: 'Paid sponsorships with no planting site yet, oldest first. Open one to write its record.',
    none: 'Every paid sponsorship has its planting record.',
    prices: 'Open, reprice or retire a drive in Services & prices.',
    market: 'Carbon market',
    marketIntro:
      'Set the price per credit and open or close trading. Every price change is kept and drawn on the chart. Growth rate: credits one planted tree grows in a year on that drive.',
    switchOff: 'Trading is switched off on this server (GREEN_TRADING). Prices can still be set.',
  },
};

// Pirento Green beyond the sponsorship (features/green/plus/): survival checks, trees given, monthly trees, planting
// days, teams, the market's alerts and limit orders, and the public drive, map, gift and team pages.
export const greenPlus = {
  checks: {
    title: 'Survival checks',
    none: (months) => `Our team checks the trees ${months.join(' and ')} months after planting.`,
    due: (months, on) => `${months}-month check due from ${on}`,
    line: (c, planted) => `${c.months} months: ${c.alive} of ${planted} alive`,
    photo: 'Photo',
  },
  gift: {
    forLabel: 'Planted for',
    from: (name) => `from ${name}`,
    share: 'Their page',
    copy: 'Copy the link',
    copied: 'Copied',
    sent: 'Texted to them',
  },
  share: {
    button: 'Share card',
    title: 'Trees planted',
    line: (n, drive) => `${n} tree${n === 1 ? '' : 's'} · ${drive}`,
    where: (site) => `Planted at ${site}`,
    check: (no) => `Check ${no} at pirento.com/verify`,
    text: (n) => `I planted ${n} tree${n === 1 ? '' : 's'} with Pirento Green.`,
  },
  monthly: {
    label: 'Monthly trees',
    title: 'A tree / every month.',
    intro:
      'Pick a drive and how many trees. Each month they are paid from your wallet and get their own order, planting record and certificate. Stop any time.',
    drive: 'Drive',
    trees: 'Trees a month',
    start: 'Start monthly trees',
    change: 'Save changes',
    stop: 'Stop the plan',
    running: (n, drive, on) => `${n} tree${n === 1 ? '' : 's'} a month on ${drive}. Next payment ${on}.`,
    stopped: 'Your plan is stopped. Start it again any time.',
    failNote: (n) => `If the wallet cannot pay ${n} times in a row, the plan stops and we tell you.`,
    wallet: 'Add money to your wallet',
  },
  events: {
    label: 'Planting days',
    title: 'Plant them / with your hands.',
    intro: 'Days our team plants with volunteers. Take a seat; we remind you the day before.',
    empty: 'No planting days are planned just now.',
    seats: (left, of) => `${left} of ${of} seats left`,
    join: 'Take a seat',
    leave: 'Give my seat back',
    joined: 'You have a seat',
    cancelled: 'Cancelled',
    name: 'Your name',
    phone: 'Mobile',
    map: 'Map',
  },
  teams: {
    label: 'Teams',
    title: 'Plant together, / count together.',
    intro:
      'A company, college, school or group. Everyone’s trees add up on one page; nobody sees who planted what or what they paid.',
    empty: 'You are not in a team yet.',
    create: 'Make a team',
    name: 'Team name',
    kind: 'Kind',
    publicLabel: 'Show the team’s page to anyone with its link',
    join: 'Join with a code',
    code: 'Join code',
    joinButton: 'Join',
    owner: 'You made this team',
    share: (code) => `Join code ${code}`,
    page: 'Public page',
    leave: 'Leave',
    close: 'Close the team',
    confirmClose: 'Close the team for everyone?',
    stats: {members: 'members', trees: 'trees', planted: 'planted', survival: 'alive at last check'},
    report: 'Your year as CSV',
    reportIntro:
      'Your own Green orders for a financial year: trees, drive, site, certificate, the last check and the invoice. For your records or a company report.',
    download: 'Download CSV',
  },
  watch: {
    alerts: 'Price alerts',
    alertsIntro: 'We tell you once when the team sets a price that reaches yours.',
    above: 'At or above',
    below: 'At or under',
    price: 'Price a credit (₹)',
    add: 'Add alert',
    fired: 'Sent',
    limits: 'Limit orders',
    limitsIntro:
      'Buy when the price is at or under your limit, or sell at or over it. Tried each time the team sets a price, while the market is open.',
    units: 'Credits',
    limit: 'Limit a credit (₹)',
    place: 'Place order',
    cancel: 'Cancel',
    status: {open: 'Waiting', running: 'Trading', done: 'Traded', failed: 'Not traded', cancelled: 'Cancelled'},
    csv: 'Your trades as CSV',
    remove: 'Remove',
  },
  drive: {
    label: 'Plantation drive',
    partner: 'Planting partner',
    about: 'About this drive',
    record: 'The record',
    sites: 'Planting sites',
    audit: 'Outside audit',
    auditBy: (by, on) => `Checked by ${by} on ${on}`,
    auditReport: 'Read the report',
    noAudit: 'Expected: an outside audit of this drive. Until then, the record is our team’s own.',
    sponsor: 'Sponsor trees here',
    stats: {trees: 'trees sponsored', planted: 'planted', survival: 'alive at last check', sites: 'sites'},
    noSurvival: 'Not checked yet',
  },
  map: {
    label: 'The map',
    title: 'Every site / with a point.',
    intro:
      'Planting sites our team recorded with coordinates, trees summed per site. Open a site on OpenStreetMap to see it up close.',
    empty: 'No site has coordinates yet.',
    open: 'Open the map',
    trees: (n) => `${n} tree${n === 1 ? '' : 's'}`,
  },
  giftPage: {
    title: 'Trees planted / for you.',
    hello: (name, from) => `${name}, ${from ? `${from} planted` : 'someone planted'} trees for you.`,
    trees: (n, drive) => `${n} tree${n === 1 ? '' : 's'} on ${drive}`,
    waiting: 'Our team is planting them. This page shows the site and date once they are in the ground.',
    planted: (site, on) => `Planted at ${site}${on ? ` on ${on}` : ''}.`,
    certificate: 'Check the certificate',
    check: (c) => `${c.alive} alive at the ${c.months}-month check.`,
    gone: 'This page is not here. Ask the person who planted the trees for the link.',
    plant: 'Plant trees yourself',
  },
  teamPage: {
    label: 'Team',
    since: (on) => `Planting together since ${on}`,
    drives: 'Drives',
    gone: 'No public team has this link.',
    join: 'Got the join code? Join from your Green dashboard.',
  },
  impactLinks: [
    ['See the map', '/green/map'],
    ['Plant with your team', '/green/dashboard/teams'],
  ],
  admin: {
    checks: 'Survival checks due',
    checksIntro:
      'Plantings whose 6 or 12-month check has come. Add the photo to the order’s documents first, then write how many are alive.',
    noChecks: 'No checks due.',
    months: 'Months',
    alive: 'Alive',
    note: 'Note',
    withPhoto: 'With the latest team photo on the order',
    save: 'Save check',
    drives: 'Drive details',
    drivesIntro:
      'The partner and a few lines shown on each drive’s public page, and an outside audit once there is one.',
    partner: 'Partner',
    about: 'About',
    auditBy: 'Audited by',
    auditOn: 'Audit date',
    auditUrl: 'Report link (https)',
    saveDrive: 'Save drive',
    events: 'Planting days',
    eventTitle: 'Title',
    at: 'Date and time',
    place: 'Place',
    seats: 'Seats',
    lat: 'Latitude',
    lng: 'Longitude',
    notes: 'Notes',
    addEvent: 'Add planting day',
    cancelEvent: 'Cancel day',
    people: (n) => `${n} coming`,
    plans: (n) => `${n} monthly plan${n === 1 ? '' : 's'} running`,
  },
};

// Pirento Black's document studio (features/black/): pick a document, answer, watch Pirento AI write it, pay, stamp,
// sign and check it on /verify.
// Pirento Black → Invoices, Bank and bills, Customers: a business's own GST invoices, the files Pirento AI reads and
// statement lines matched to them, and each client's statement of account.
// Pirento Black for professionals (CA, advocate, tax professional) and the people who give them access.
export const blackPro = {
  join: {label: 'Join', title: 'For CAs, advocates / and tax professionals.'},
  practice: {label: 'Clients', title: 'Your clients. / Their books, returns and papers.'},
  billing: {label: 'Billing', title: 'Your daily bill. / Paid by itself.'},
  bharatId: {
    title: 'First, your own Bharat ID',
    body: 'Pirento Black is only for CAs, advocates and tax professionals, each with their own issued Bharat ID. Get it, then send your registration for our team to check; Black opens once both are done.',
    get: 'Get your Bharat ID',
  },
  apply: {
    title: 'Join as a CA, advocate or tax professional',
    body: 'Pirento Black is only for professionals. Put in your clients’ details, keep their books, make their documents and prepare and file their returns from one account. Your Bharat ID is issued; our team checks your registration next, and Black opens once it is approved.',
    kind: 'You are',
    name: 'Name as on your registration',
    firm: 'Firm (if any)',
    council: 'State Bar Council',
    pan: 'Your PAN',
    mobile: 'Mobile',
    cert: 'Registration certificate',
    certHelp:
      'Your ICAI membership or certificate of practice, Bar Council enrolment, or GST practitioner certificate. PDF, JPG or PNG, up to 5 MB. Only our team sees it.',
    certHave: (name) => `${name} is with our team. Choose a file only to replace it.`,
    certNeeded: 'Add your registration certificate.',
    certTypes: 'The certificate must be a PDF, JPG or PNG of up to 5 MB.',
    send: 'Send for checking',
    sent: 'Sent. Our team checks your registration and certificate and tells you.',
    status: {
      requested: 'Our team is checking your registration.',
      rejected: 'Not approved',
      paused: 'Paused by our team',
    },
  },
  clients: {
    add: 'Add a client',
    addNote: 'Their card here; their books, documents and returns are kept by you on Pirento Black.',
    editTitle: (n) => `Edit ${n}`,
    audit: 'Accounts are audited (the income tax return is due 31 October)',
    groups: {who: 'Who they are', reach: 'Where and how to reach them', work: 'What you do for them'},
    name: 'Client name (as on PAN)',
    type: 'Kind of client',
    pan: 'PAN',
    gstin: 'GSTIN',
    born: 'Date of birth or incorporation',
    address: 'Address',
    state: 'State',
    contact: 'Person to speak to',
    email: 'Email',
    mobile: 'Mobile',
    gstFrequency: 'GST returns',
    services: 'Services you give them',
    notes: 'Your notes (only you see them)',
    save: 'Add client',
    saveEdit: 'Save changes',
    cancel: 'Cancel',
    edit: 'Edit card',
    none: 'No clients yet. Add the first one below.',
    noServices: 'No services chosen yet.',
    count: (n) => `${n} client${n === 1 ? '' : 's'}`,
    open: 'Open their books',
    end: 'Stop',
    endAsk: (n) => `Stop working for ${n}? Their books stay.`,
    via: {made: 'Kept by you', granted: 'Their own account'},
    search: 'Find a client',
  },
  due: {
    label: 'Overview',
    heading: 'Every client’s / returns due.',
    title: 'Returns due',
    body: 'From each client card: the latest GSTR-1 and GSTR-3B (the quarter under QRMP) and last year’s income tax return, with where each stands in that client’s books.',
    none: 'Nothing due. Choose GST filing or ITR filing on a client’s card to track it here.',
    cols: ['Client', 'Return', 'Period', 'Due', 'Where it stands'],
    kinds: {gstr1: 'GSTR-1', gstr3b: 'GSTR-3B', itr: 'Income tax return'},
    state: {filed: 'Filed', started: 'Started', todo: 'To do'},
    late: 'late',
    file: 'Open',
    elsewhere: 'Filed elsewhere',
    ackAsk: 'Acknowledgement or ARN (leave empty if you do not have it)',
    books: (unread, loose) =>
      [
        unread && `${unread} file${unread === 1 ? '' : 's'} to read`,
        loose && `${loose} bank line${loose === 1 ? '' : 's'} to explain`,
      ]
        .filter(Boolean)
        .join(' · '),
    checked: (d) => `Due dates as notified, last checked ${d}. The GST portal and the department may extend them.`,
  },
  bar: {
    working: (n) => `Working on ${n}’s books`,
    own: 'Back to your firm’s own books',
    pick: 'Books of',
    self: 'Your firm (own books)',
    charged: 'Work here goes on your daily bill.',
    gone: 'You no longer have access to those books.',
  },
  bills: {
    how: 'Work you do for clients is added up each day. The next day it becomes one bill, taken from your wallet; when the wallet is short, from your bank through auto-pay. An unpaid bill stops new work for clients until it is paid.',
    prices: 'What each piece of work costs',
    docPrice: 'Each document: its own price, shown when you make it. Its e-stamp is paid from your wallet at once.',
    free: 'Not charged',
    limit: (x) => `Daily limit: ${x}`,
    today: 'Today so far',
    todayCount: (n) => `${n} piece${n === 1 ? '' : 's'} of work`,
    list: 'Bills',
    none: 'No bills yet.',
    status: {open: 'To be taken', collecting: 'Bank debit under way', paid: 'Paid', failed: 'Not paid'},
    via: {wallet: 'from wallet', mandate: 'from bank', none: ''},
    pay: 'Pay now from wallet',
    lines: 'Work on this bill',
    held: 'A bill is unpaid. Add money to your wallet and pay it to go on working for clients.',
    wallet: 'Add money to your wallet',
    notPro: 'Billing opens once our team approves your registration.',
  },
  autopay: {
    title: 'Bank auto-pay',
    body: 'An eNACH mandate with your bank. Pirento takes a daily bill from it only when your wallet is short, never more than your limit.',
    off: 'Bank auto-pay is being set up.',
    max: 'Most in one debit (₹)',
    mobile: 'Mobile linked to your bank',
    start: 'Set up auto-pay',
    check: 'Check with the bank',
    active: (x) => `Auto-pay is on, up to ${x} a debit.`,
    state: {active: 'Auto-pay is on.', requested: 'Waiting for your bank.', failed: 'Your bank did not register it.'},
  },
};

export const blackBooks = {
  invoices: {
    label: 'Invoices',
    title: 'Bill your clients. / Know who has paid.',
    intro:
      'Make GST invoices for your clients: tax is split CGST and SGST within your state, IGST across states. Upload your bank statement under Bank and bills and each receipt is matched to its invoice.',
    business: 'Your business on the invoice',
    businessNote: 'Printed on every invoice you make. Invoices already made keep the details they were made with.',
    saveBusiness: 'Save business details',
    make: 'Make an invoice',
    needClient: 'Add a client under Clients first.',
    client: 'Client',
    date: 'Invoice date',
    due: 'Due date',
    notes: 'Notes on the invoice',
    line: 'Item or service',
    hsn: 'HSN / SAC',
    qty: 'Qty',
    rate: 'Rate (₹, before GST)',
    gst: 'GST %',
    addLine: 'Add a line',
    removeLine: 'Remove',
    create: 'Make the invoice',
    list: 'Your invoices',
    empty: 'No invoices yet.',
    received: 'Received',
    open: 'Open',
    cancel: 'Cancel invoice',
    cancelled: 'Cancelled',
    print: 'Print or save as PDF',
    back: 'All invoices',
    plain:
      'Made from the details you gave. Pirento does not file it or generate an e-invoice IRN; e-invoicing on the government portal is Expected.',
  },
  bank: {
    label: 'Bank and bills',
    title: 'Upload it. / Pirento AI reads it.',
    intro:
      'Upload client copies of sales invoices, purchase bills and bank statements (PDF, photo, or the CSV your bank gives). Pirento AI reads them; check what it read. Statement lines are then matched to invoices and bills of the same amount.',
    kind: 'What is it?',
    file: 'File (PDF, JPG, PNG or CSV, up to 5 MB)',
    forClient: 'Client (for a sales copy)',
    upload: 'Upload and read',
    reading: 'Reading…',
    list: 'Your files',
    empty: 'Nothing uploaded yet.',
    status: {reading: 'Reading', read: 'Read', failed: 'Could not read'},
    readAgain: 'Read again',
    check: 'Check what was read',
    save: 'Save',
    remove: 'Delete',
    download: 'Download',
    lines: 'Statement lines',
    onlyOpen: 'Only unmatched',
    auto: 'Match by amount',
    autoDone: (n) => `${n} line${n === 1 ? '' : 's'} matched.`,
    matchTo: 'Match to…',
    unmatch: 'Unmatch',
    headOf: 'Or put under…',
    headNote:
      'A line no invoice or bill explains (rent, salaries, your own money) goes under a head; the profit and loss counts it.',
    noLines: 'No statement lines yet.',
    bill: {
      party: 'Party',
      gstin: 'GSTIN',
      number: 'Number',
      date: 'Date',
      taxable: 'Taxable (₹)',
      cgst: 'CGST (₹)',
      sgst: 'SGST (₹)',
      igst: 'IGST (₹)',
      total: 'Total (₹)',
    },
    caveat: 'Pirento AI can misread a figure. Check each file before you rely on it.',
    imports: {
      title: 'Import from billing software',
      intro:
        'Bring in your sales or purchase register from the software you bill with. Each row becomes a sales copy or purchase bill here, ready to check and to match to your bank.',
      source: 'Software',
      kind: 'Register',
      sales: 'Sales register',
      purchases: 'Purchase register',
      file: 'Register exported as CSV (up to 2 MB)',
      button: 'Import',
      tooBig: 'Up to 2 MB; export one month or quarter at a time.',
      done: (added, skipped) =>
        `${added} row${added === 1 ? '' : 's'} added${skipped ? `, ${skipped} already here and skipped` : ''}.`,
      how: {
        tally: 'In Tally, open the Sales or Purchase Register and export it as CSV or Excel (save Excel as CSV).',
        zoho: 'In Zoho Books, open the sales or purchase report and export it as CSV.',
        vyapar: 'In Vyapar, open the sale or purchase report, export it to Excel and save it as CSV.',
        busy: 'In Busy, open the Sales or Purchase Register, export it and save it as CSV.',
        other:
          'Any CSV with a header row: the invoice date, invoice or voucher number, party, GSTIN, taxable value, CGST, SGST, IGST and total.',
      },
    },
  },
  reports: {
    label: 'Reports',
    title: 'Your year. / In numbers.',
    intro:
      'Counted from your books here: invoices you made, sales copies and purchase bills you uploaded or imported, and your bank lines. Check them with your accountant before you file.',
    year: 'Financial year',
    fy: (fy) => `FY 20${fy.slice(0, 2)}-${fy.slice(3)}`,
    empty: 'Nothing in this year yet. Make invoices, or upload or import your bills and statements.',
    sales: 'Sales',
    purchases: 'Purchases',
    beforeGst: 'Before GST',
    margin: 'Sales less purchases',
    marginNote: 'Not profit: see the profit and loss below',
    gstOut: 'GST on sales',
    gstIn: 'GST on purchases',
    gstNet: 'GST out less in',
    gstNetNote: 'Before the set-off order and credit carried forward that the return works out',
    byMonth: 'Month by month',
    csv: 'Download CSV',
    cols: [
      'Month',
      'Sales',
      'GST on sales',
      'Purchases',
      'GST on purchases',
      'GST out less in',
      'Sales less purchases',
      'Bank in',
      'Bank out',
    ],
    total: 'Total',
    owed: 'What customers still owe, by age',
    pl: {
      title: 'Profit and loss',
      sales: 'Sales (before GST)',
      purchases: 'Purchases (before GST)',
      gross: 'Gross profit',
      income: 'Other income',
      expenses: 'Expenses',
      net: 'Net profit',
      loss: 'Net loss',
      apart: 'Not in profit and loss (capital, loans, tax, assets, transfers)',
      loose: (n, inn, out) =>
        `${n} bank line${n === 1 ? '' : 's'} (in ${inn}, out ${out}) match no invoice or bill and have no head, so are not counted. Put them under a head in Bank and bills.`,
      note: 'Figures to check, not audited accounts: opening and closing stock, depreciation and dues at the year end are not in the books.',
    },
    counted: (c) =>
      `From ${c.invoices} invoice${c.invoices === 1 ? '' : 's'}, ${c.sales} sales cop${c.sales === 1 ? 'y' : 'ies'}, ${c.purchases} purchase bill${c.purchases === 1 ? '' : 's'} and ${c.bankLines} bank line${c.bankLines === 1 ? '' : 's'}.`,
    caveat:
      'These are figures to check, not a filed return. An invoice made here and also uploaded as a sales copy counts twice: keep each sale in one place.',
    check: {
      title: 'Books check',
      clean: 'Nothing to fix found in this year’s books.',
      fix: 'Fix:',
      look: 'Look:',
      ca: {
        title: 'Have a CA look',
        body: 'This check runs plain rules over your books; it is not an audit. Book our team’s tax review of your books and returns, or talk to a CA about what to correct.',
        book: 'Book a tax review',
        talk: 'Talk to a CA',
      },
    },
  },
  gst: {
    label: 'GST returns',
    title: 'Your GST month. / Ready to file.',
    intro:
      'GSTR-1 and GSTR-3B figures for one month, counted from your books here. Check them, then file from here, upload on the GST portal, or let our team file.',
    month: 'Return month',
    due: (r1, r3b) => `For a monthly filer: GSTR-1 is due by ${r1}, GSTR-3B by ${r3b}.`,
    empty: 'Nothing in this month yet. Make invoices, or upload or import your sales and purchase bills.',
    problems: 'Needs your eye',
    gstr1: 'GSTR-1: sales',
    b2b: 'To registered buyers (B2B)',
    b2cs: 'To buyers without GSTIN (B2C small)',
    counts: (n, tax) => `${n} invoice${n === 1 ? '' : 's'} · GST ${tax}`,
    json: 'Download GSTR-1 JSON',
    jsonNote:
      'Open the file in the GST portal’s offline tool and check it before you upload. B2C large sales, HSN summary and documents issued are entered on the portal.',
    gstr3b: 'GSTR-3B: tax to pay',
    cols: ['', 'IGST', 'CGST', 'SGST'],
    rows: {outward: 'Tax on sales (3.1 a)', itc: 'Input tax credit (4 A 5)', net: 'Out less in'},
    netNote:
      'Before the set-off order, credit carried forward, reverse charge and late fees, which the portal works out. Credit counts only when the seller has filed it in your GSTR-2B.',
    file: {
      title: 'File it',
      body: 'Upload the JSON yourself on the GST portal, or book our team to check your books and file both returns for you.',
      team: 'Book GST filing',
    },
    caveat:
      'These are figures from your books. Nothing reaches the GST portal until you file from here with the OTPs, or our team files it.',
  },
  itr: {
    label: 'Income tax',
    title: 'Your income tax. / From your books.',
    intro:
      'Your year’s sales from the books here and the least presumptive income you may show, then your tax in both regimes, and the return filed and e-verified from here, or by our team.',
    year: 'Financial year',
    fy: (fy) => `FY 20${fy.slice(0, 2)}-${fy.slice(3)}`,
    kind: 'You are',
    kinds: {
      business: 'A business (trading, shop, services)',
      profession: 'A professional (doctor, lawyer, CA, designer …)',
    },
    cash: 'Of that, received in cash (₹)',
    receipts: 'Sales in your books',
    receiptsNote: 'Before GST, from invoices and sales copies',
    digital: 'Received by bank or UPI',
    rates: (r) =>
      r.cashRate === r.digitalRate
        ? `${r.digitalRate}% of all receipts`
        : `${r.digitalRate}% of these, ${r.cashRate}% of cash`,
    least: 'Least income to show',
    leastNote: (s) => `Presumptive income under ${s} (Section 58 from tax year 2026-27)`,
    within: (limit) => `Within the ${limit} limit for presumptive income.`,
    over: (limit) =>
      `Above the ${limit} limit: presumptive income is not open to you this year; books and possibly a tax audit apply. Talk to a CA.`,
    points: [
      'You may show more income than this, never less unless your books are audited.',
      'The higher limit holds only while cash is at most 5% of what you received.',
      'Salary, rent, interest and capital gains are added apart, and the return also asks for deductions you choose.',
    ],
    file: {
      title: 'File it',
      body: 'Book our team to work out the tax in both regimes and file your return, or talk to a CA first.',
      team: 'Book ITR filing',
      ca: 'Talk to a CA',
    },
    caveat: (d) =>
      `Rules as Pirento last checked them on ${d}. These are figures to check, not a filed return or tax advice.`,
    compute: {
      title: 'Your tax, both regimes',
      body: 'Fill in what applies; leave the rest empty. Business income starts at the least presumptive income above. The tax is worked out the way the return’s computation does it, in the new regime and the old one.',
      groups: {
        you: 'About you',
        income: 'Income for the year (₹)',
        gains: 'Capital gains (₹)',
        deductions: 'Deductions: old regime only, except employer’s NPS (₹)',
        paid: 'Tax already paid (₹)',
      },
      age: 'Age during the year',
      ages: {below60: 'Below 60', senior: '60 to 79', super: '80 or more'},
      resident: 'Resident in India this year',
      presumptive: 'Business income is presumptive (44AD / 44ADA)',
      fields: {
        salary: 'Salary (gross)',
        hraExempt: 'HRA exempt',
        profTax: 'Professional tax paid',
        rent: 'Rent from a let-out house (after municipal tax)',
        homeLoanInterest: 'Home loan interest',
        business: 'Business or profession',
        otherSources: 'Interest on deposits and other income',
        savingsInterest: 'Savings account interest',
        stcg111A: 'Short-term on listed shares and equity funds (111A)',
        stcgOther: 'Other short-term gains',
        ltcg112A: 'Long-term on listed shares and equity funds (112A)',
        ltcgOther: 'Other long-term gains (112)',
        c80C: '80C (PF, PPF, ELSS, LIC, tuition …)',
        ccd1B: 'Your own NPS, 80CCD(1B)',
        ccd2: 'Employer’s NPS, 80CCD(2)',
        d80D: 'Health insurance, 80D',
        otherDeductions: 'Other deductions (80G, 80E …)',
        tds: 'TDS and TCS',
        advanceTax: 'Advance tax',
        selfAssessment: 'Self-assessment tax',
      },
      regimes: {new: 'New regime', old: 'Old regime'},
      rows: [
        ['gross', 'Gross total income'],
        ['standard', 'Standard deduction'],
        ['deductions', 'Deductions'],
        ['totalIncome', 'Total income'],
        ['slabTax', 'Tax at slab rates'],
        ['specialTax', 'Tax on capital gains at special rates'],
        ['rebate', 'Rebate under 87A'],
        ['surcharge', 'Surcharge'],
        ['relief', 'Marginal relief'],
        ['cess', 'Health and education cess (4%)'],
        ['tax', 'Tax for the year'],
        ['paid', 'Already paid'],
      ],
      balanceRow: 'Left to pay, or refund',
      balance: (b) => (b >= 0 ? 'To pay' : 'Refund'),
      better: (r, saves) => `The ${r} regime costs ${saves} less.`,
      same: 'Both regimes come to the same tax.',
      form: (f) => `The return that fits: ${f}.`,
      switch:
        'With business income, you may move from the new regime to the old (Form 10-IEA before the due date) and back only once in your life. Salaried people choose each year.',
      left: 'Not counted here: interest for late or short advance tax (234A/B/C), losses carried from earlier years, income of family members clubbed with yours, and agricultural income.',
    },
  },
  filing: {
    label: 'Filings',
    title: 'Returns filed. / With the proof.',
    intro:
      'Every return filed from Pirento Black on these books, with its acknowledgement number or ARN, and those you filed elsewhere and marked here.',
    none: 'Nothing filed from here yet.',
    outside: {
      title: 'Filed on the portal or elsewhere?',
      body: 'Mark it here so these books and your CA’s tracker count it. No money moves.',
      kind: 'Return',
      period: (itr) => (itr ? 'Financial year (25-26)' : 'Month (YYYY-MM; the quarter’s last month under QRMP)'),
      ack: 'Acknowledgement or ARN',
      save: 'Mark filed',
      tag: 'filed elsewhere',
      undo: 'Take back',
    },
    names: {itr: 'Income tax return', gstr1: 'GSTR-1', gstr3b: 'GSTR-3B'},
    status: {
      consent: 'Waiting for the OTP',
      ready: 'Ready to submit',
      paying: 'Being submitted',
      submitted: 'Waiting for the verification OTP',
      filed: 'Filed',
      failed: 'Stopped',
    },
    ack: {itr: 'Acknowledgement', gstr1: 'ARN', gstr3b: 'ARN'},
    title2: 'File it from here',
    off: 'Filing straight from Pirento: Expected. Our team files it for you meanwhile.',
    itrBody:
      'Pirento files as your e-return intermediary. The income tax department texts the taxpayer an OTP to allow it; the return is then submitted and e-verified with an Aadhaar OTP.',
    gstBody:
      'Pirento files through a GST Suvidha Provider. GSTN texts the registered mobile an OTP to open a session; the return is saved, submitted and filed with the EVC OTP to the authorised signatory.',
    pan: 'PAN',
    dob: 'Date of birth (or incorporation)',
    gstin: 'GSTIN',
    username: 'GST portal username',
    signatory: 'Authorised signatory’s PAN',
    which: 'Return',
    start: 'Send the OTP',
    otp: 'OTP',
    sendOtp: 'Confirm',
    resend: 'Send again',
    stop: 'Stop',
    otpFor: {
      consent: {itr: 'OTP from the income tax department', gst: 'OTP from GSTN'},
      submitted: {itr: 'Aadhaar OTP to e-verify', gst: 'EVC OTP to the signatory'},
    },
    prefill: 'What the department already has for this year',
    usePrefill: 'Use these figures',
    submit: (price) => `Submit the return${price ? ` · ${price}` : ''}`,
    submitNote: 'Check every figure first. A filed return can only be revised on the portal.',
    filed: (ack) => `Filed. ${ack}`,
    view: 'All filings',
  },
  clients: {
    label: 'Customers',
    title: 'Your customers. / What each one owes.',
    intro:
      'Add the people and companies you bill. Open one for their statement of account: invoices, what came in and the balance.',
    add: 'Add a customer',
    edit: 'Edit',
    save: 'Save customer',
    fields: {
      name: 'Name',
      gstin: 'GSTIN (if registered)',
      state: 'State',
      address: 'Address',
      email: 'Email',
      phone: 'Mobile',
    },
    empty: 'No customers yet.',
    statement: 'Statement of account',
    billed: 'Billed',
    received: 'Received',
    balance: 'Balance due',
    csv: 'Download CSV',
    noRows: 'Nothing billed to this customer yet.',
  },
};

export const blackStudio = {
  label: 'Make a document',
  title: 'Say what you need. / Watch it written.',
  intro:
    'Type the document you need and pick it from the list. Answer a few questions; Pirento AI writes it beside you and asks what is still missing. The preview is marked and has words cut until you pay. Then it is stamped, signed with Aadhaar and carries a code anyone can check.',
  search: 'What document do you need?',
  searchHint: 'Rent agreement, affidavit, NOC for GST…',
  none: 'Nothing matches. Try other words, or ask our team through Support.',
  start: 'Start',
  stamp: 'On stamp paper',
  noStamp: 'No stamp needed',
  notOnSale: 'Price coming soon',
  mine: 'Your documents',
  empty: 'Nothing made yet.',
  open: 'Open',
  delete: 'Delete draft',
  status: {draft: 'Draft', paying: 'Paying', signing: 'Out for signing', ready: 'Ready', failed: 'Not finished'},
  back: 'All documents',
  questions: 'Questions',
  aiAsks: 'Pirento AI also needs',
  update: 'Write the document',
  updating: 'Writing the document…',
  next: 'Save and next',
  saving: 'Saving…',
  backStep: 'Back',
  steps: 'Steps of the form',
  stepOf: (n, of) => `Step ${n} of ${of}`,
  aiStep: 'Pirento AI needs these to finish the document. Answer what you can; leave the rest blank.',
  reviewStep: 'Check and pay',
  reviewNote:
    'Read the page beside you. Change any answer from the steps above; the page is written again when you finish a step.',
  reviewEmpty: 'Fill the steps first; the document is written after the last one.',
  editAnswers: 'Change the answers',
  aiLeft: (n) => `${n} rounds of Pirento AI left on this document`,
  aiOff: 'Pirento AI is not switched on yet. Your answers are saved.',
  preview: 'Live preview',
  previewNote: 'A preview, not the document: marked, with words cut out. The full text comes once it is paid for.',
  previewPdf: 'Download the preview',
  previewBody: 'The clauses Pirento AI writes from your answers appear here after the last step.',
  fullScreen: 'Full screen',
  seePage: 'See the page',
  close: 'Close',
  pick: 'Pick one',
  notes: 'Before you use it',
  missing: 'Still blank in the draft',
  pay: {
    title: 'Pay and finish',
    price: 'Document',
    stamp: 'E-stamp',
    stampPick: 'State and stamp value',
    stampNone: 'No e-stamp',
    stampNote:
      'The e-stamp is government duty, bought through Digio and put on the first page. Check the value your state asks for this document; our team can help through Support.',
    stampMissing: 'E-stamps for your state are not on offer yet. Ask our team through Support.',
    sign: 'Sign with Aadhaar eSign (each party gets a link by SMS)',
    total: 'Total from your wallet',
    button: 'Pay and finish',
    wallet: 'Add money to your wallet',
    notOnSale: 'This document is not on sale yet. Our team is setting its price.',
  },
  done: {
    signing: 'Sent for signing. Each party signs with Aadhaar from the SMS link; we keep the signed copy here.',
    check: 'Check the signatures',
    ready: 'Ready.',
    download: 'Download PDF',
    code: 'Verification code',
    verify: 'Open its check page',
    failed: 'This document could not be finished. Anything paid went back to your wallet.',
  },
  caveat:
    'Pirento AI writes from your answers; no lawyer or CA checks it. For a document that matters a great deal, have our team look at it through a Pirento Black or Legal service.',
  fileCheck: {
    title: 'Check a copy',
    intro: 'Choose the PDF you were given. It is checked in your browser and never uploaded.',
    same: 'This copy is exactly the paper issued.',
    different: 'This copy is not the paper issued: it was changed, or it is another document.',
  },
};

// Dashboards of the order-based products (Legal, Black, Green, Giftox): section names and headings.
export const orderDashboard = {
  recent: {label: 'Latest', title: 'Your latest / orders.'},
  glance: {label: 'At a glance', title: 'Your work with us.'},
  waiting: {label: 'Needs you', title: 'Waiting / on you.', empty: 'Nothing is waiting on you.'},
  orders: {label: 'Your orders', title: 'Every order, / step by step.', empty: 'No orders yet.'},
  start: {
    label: 'Start something',
    // Legal shows its areas of law; the other products show their services and prices.
    legalTitle: 'Pick an area / of law.',
    title: 'Order / something new.',
  },
  documents: {
    label: 'Documents',
    title: 'Every paper, / both ways.',
    intro: 'What you sent us and what our team sent back, across all your orders. Add a document from inside an order.',
    empty: 'No documents yet. Open an order to add the papers it needs.',
  },
  consultations: {
    label: 'Consultations',
    title: 'Talk to / an expert.',
    intro: 'Book a paid consultation with a lawyer, CA or CS, then pick a time for the call on its order.',
    mine: 'Your consultations',
    // The catalogue's consultation area; the first four are the quick calls.
    area: 'Consultation & Support',
  },
  wallet: {
    label: 'Wallet',
    title: 'One wallet, / every product.',
    intro: 'The same Pirento wallet and balance in every product. Add money once, pay anywhere.',
    paid: 'Paid from your wallet here',
  },
};

// Pirento Legal's desk: quotes in parts, the call's time, the expert, renewals, ratings, court cases and the
// documents a person makes themselves (features/legal/desk/).
export const legalDesk = {
  quote: {
    label: (part, of) => `Quote · part ${part} of ${of}`,
    from: (no) => `Sent after order #${no}`,
    held: 'Opens for payment when our team reaches this part.',
    decline: 'Decline this quote',
    confirmDecline: 'Decline the quote? Every unpaid part of it is cancelled.',
  },
  consult: {
    label: 'Your call',
    pick: 'Pick a time for your call',
    none: 'No free times right now. Write to the team in Messages and they will add one.',
    booked: (when, minutes) => `${when} · ${minutes} minutes`,
    with: (name) => `With ${name}`,
    join: 'Join the call',
    move: 'Choose another time',
    moveNote: 'You can change the time up to two hours before the call.',
  },
  expert: {
    label: 'Working on this',
    years: (n) => `${n} year${n === 1 ? '' : 's'} in practice`,
    note: 'Shown only to you, on your order.',
  },
  renewal: (day) => `Due again on ${day}. We will remind you 60, 30 and 7 days before.`,
  renewAgain: 'Order it again',
  rating: {
    label: 'How did we do?',
    comment: 'Anything to tell us (optional)',
    send: 'Send rating',
    thanks: (n) => `You rated this ${n} out of 5. Thank you.`,
    note: 'Ratings go to our team only.',
  },
  make: {
    label: 'Make a document',
    title: 'Fill it in, / sign with Aadhaar.',
    intro:
      'Simple documents you make yourself: fill in the details, pay from your wallet, and every party signs with Aadhaar eSign on their own phone, on an e-stamp where it is set up. A lawyer does not check these; for anything unusual, book a reviewed service.',
    pay: (price) => `Pay ${price} and send for signing`,
    mine: 'Your documents',
    empty: 'No documents made yet.',
    status: {signing: 'Out for signing', signed: 'Signed', failed: 'Not sent, refunded', paying: 'Paying'},
    check: 'Check signatures',
    download: 'Download signed PDF',
    sent: 'Sent. Each party gets a link by SMS to sign with Aadhaar.',
  },
  cases: {
    label: 'Court cases',
    title: 'Every hearing, / on time.',
    intro:
      'Keep each case with its CNR number, court and next hearing date; we remind you 3 days and 1 day before. Cases our team handles for you show here too. Looking a case up on eCourts by its CNR is Expected.',
    add: 'Add a case',
    fields: {title: 'What the case is about', cnr: 'CNR number (optional)', court: 'Court', next: 'Next hearing'},
    note: 'What happened at the last hearing (optional)',
    save: 'Save',
    close: 'Mark closed',
    reopen: 'Reopen',
    remove: 'Remove',
    empty: 'No cases yet.',
    next: (day) => `Next hearing ${day}`,
    noDate: 'No hearing date set',
    closed: 'Closed',
    byTeam: 'Tracked by our team',
  },
  staff: {
    quote: 'Send a quote',
    quoteIntro: 'One to six parts. The first is payable at once; the others wait until you open them.',
    part: (i) => `Part ${i}`,
    addPart: 'Add a part',
    service: 'Service (leave empty for this one)',
    quoteNote: 'Note for the customer (optional)',
    send: 'Send quote',
    rated: (n) => `Rated ${n} of 5.`,
    quoted: 'A quote was sent from this order.',
    release: 'Open this part for payment',
    renewal: 'Renews on (for the reminders)',
    clear: 'Clear',
    cases: 'Court cases',
    addCase: 'Track a case',
  },
  admin: {
    slots: {label: 'Time slots', intro: 'Free times customers can book for a paid consultation, with your call link.'},
    date: 'Date',
    times: 'Times (comma separated, e.g. 10:00, 10:30)',
    minutes: 'Minutes',
    link: 'Meet or Zoom link',
    add: 'Add times',
    free: 'Free',
    booked: (no) => `Booked · order #${no}`,
    remove: 'Remove',
    experts: {
      label: 'Expert profiles',
      intro:
        'What a customer sees about whoever works their order: name, title, qualification and registration. Never shown on public pages.',
    },
    me: 'Your profile',
    save: 'Save profile',
    ratings: {label: 'Ratings', intro: 'What customers said after a Legal order was completed. Only the team sees it.'},
    average: (n) => `Average ${n.toFixed(1)} of 5`,
  },
};

// The Pirento dashboard's own pages: the account's money and records across every product.
export const hub = {
  payments: {title: 'Payments', label: 'Every product', heading: 'Every rupee, / in and out.'},
  invoices: {
    label: 'Plans and purchases',
    heading: 'Paid from your wallet, / invoiced too.',
    empty: 'No invoices for plans or purchases yet. They appear when you buy a plan, a place or carbon credits.',
    back: 'Receipts',
  },
  spending: {
    label: 'Spending',
    heading: 'What you spent, / month by month.',
    year: 'Financial year',
    byMonth: 'By month',
    byProduct: 'By product',
    total: 'Total for the year',
    none: 'No invoices in this financial year.',
    csv: 'Download the year (CSV)',
    print: 'Print every invoice',
    note: 'Counted from your invoices, cancelled ones left out. Amounts include GST.',
  },
  subscriptions: {
    title: 'Subscriptions',
    label: 'Plans',
    heading: 'Plans / and passes.',
    // True today: plans are bought from the wallet for a set number of months; only an AI plan can renew, if you say so.
    empty:
      'Pirento products are paid per order. Pirento AI and Vault plans are bought from your wallet for a set number of months; only a Pirento AI plan renews, and only when you switch that on.',
    pass: {
      label: 'Pirento Pass',
      title: 'Pirento AI and Vault / for one price.',
      intro:
        'A pass gives a Pirento AI plan and a Pirento Vault plan together, paid once from your wallet. It does not renew.',
      none: 'No pass is on offer right now.',
      months: (n) => `${n} month${n === 1 ? '' : 's'}`,
      gives: (name, product) => `${product} · ${name}`,
      buy: (price) => `Pay ${price} from wallet`,
      confirm: (name, price) => `Pay ${price} from your wallet for ${name}?`,
      done: (name) => `${name} is on. Your plans are in Pirento AI and Vault.`,
      yours: 'Your passes',
      bought: (day) => `Bought ${day}`,
      waiting: 'One plan is still being switched on; open this page again in a minute.',
      vaultNote: 'The Vault plan needs your issued Bharat ID.',
    },
    invite: {
      label: 'Invite friends',
      title: 'Bring a friend, / both save.',
      intro: (r) =>
        `Your friend gets ${r.friendPercent}% off their first order (up to ₹${r.friendMaxRupees}). When that order is done you get a ₹${r.rewardRupees} code for an order of ₹${r.rewardMinRupees} or more, good for ${r.rewardDays} days. Codes only, never cash.`,
      off: 'Invites are not open yet.',
      code: 'Your invite code',
      copy: 'Copy link',
      copied: 'Link copied',
      share: (code, link) => `Use my Pirento invite code ${code} for a discount on your first order: ${link}`,
      friends: (n) => `${n} friend${n === 1 ? '' : 's'} paid with your code`,
      earned: 'Codes you earned',
      reward: (c) => `₹${c.value} off an order of ₹${c.minAmount} or more`,
      used: 'Used',
      until: (day) => `Until ${day}`,
    },
  },
};

/** The one support desk. `?product=<slug>` (and `&order=<no>`) say where someone came from. */
export const support = {
  title: 'Support',
  // Asked once a request is closed; only the team reads the answer.
  rating: {
    ask: 'How did we do?',
    note: 'Only our team reads this. It helps us answer better.',
    comment: 'Anything to add',
    send: 'Send rating',
    thanks: (stars) => `You rated this ${stars} out of 5. Thank you.`,
    team: (stars) => `Customer rated ${stars} out of 5`,
  },
  heading: 'How can / we help?',
  intro: 'One desk for every Pirento product, your account and your wallet. A person on our team replies.',
  about: 'Related product',
  general: 'My account or wallet',
  tabs: [
    {id: 'tickets', label: 'My tickets'},
    {id: 'chat', label: 'Live chat'},
    {id: 'email', label: 'Email'},
    {id: 'call', label: 'Callback'},
  ],
  // Quick topics fill in the form; the customer can still change anything.
  topics: [
    {
      title: 'Billing and payments',
      body: 'Charges, refunds, receipts, the wallet.',
      subject: 'Billing question',
      priority: 'medium',
    },
    {
      title: 'Technical help',
      body: 'Something on the site is not working.',
      subject: 'Something is not working',
      priority: 'high',
    },
    {
      title: 'Account access',
      body: 'Sign-in, codes, password, security.',
      subject: 'Trouble signing in',
      priority: 'high',
    },
  ],
  priorities: [
    {id: 'low', label: 'Low · when you can'},
    {id: 'medium', label: 'Medium'},
    {id: 'high', label: 'High · it blocks me'},
  ],
  chat: {
    title: 'Chat with / the team.',
    intro: 'A conversation that stays on record. Our team answers here, and you can come back to it any time.',
    start: 'Start a chat',
    subject: 'Live chat',
  },
  email: {
    title: 'Write to / us.',
    intro: 'Prefer your own email? Send it to our support address and the team replies by email.',
  },
  call: {
    title: 'We call / you back.',
    intro:
      'Leave your number and what it is about. Someone from the team calls you, and the request stays under My tickets.',
    topics: ['An order', 'A payment or refund', 'My account', 'Something else'],
    done: 'Callback requested. You can follow it under My tickets.',
  },
};

// The ecosystem dashboard: quick actions and the first things worth doing.
export const dashboard = {
  // Pirento AI's weekly note on the overview: the latest one, or how to switch it on.
  week: {
    label: 'Your week',
    off: 'Every Sunday Pirento AI can write you one note on your week across Pirento: bills due, orders moving, what to do next.',
    on: 'Your first note comes on Sunday.',
    turnOn: 'Switch it on',
    more: 'Settings',
  },
  security: {
    sessions: 'Signed in now',
    thisOne: 'This browser',
    since: (d) => `Signed in ${d}`,
    end: 'Sign out',
    history: 'Last sign-ins',
    noHistory: 'Sign-ins are listed from now on.',
    notYou: 'Not you? Sign out of every device below, then change your password.',
    export: 'Download all my data',
    exportNote:
      'One JSON file with what every Pirento product keeps about you. Pirento Vault stays apart: it opens with your PIN.',
  },
  actions: [
    {label: 'Browse legal services', to: '/legal/services'},
    {label: 'Apply for Bharat ID', to: '/bharat-id/dashboard'},
    {label: 'Ask Pirento AI', to: '/ai/dashboard'},
    {label: 'Get help', to: '/support'},
  ],
  // Done-or-not is worked out from your own records in DashboardPage.
  steps: [
    {id: 'name', title: 'Add your name', body: 'So our team knows what to call you.', to: '/account'},
    {
      id: 'order',
      title: 'Place your first order',
      body: 'Every price is shown before you start.',
      to: '/legal/services',
    },
    {
      id: 'identity',
      title: 'Apply for Bharat ID',
      body: 'Seven short steps, a video KYC and an Aadhaar eSign.',
      to: '/bharat-id/dashboard',
    },
    {
      id: 'certificate',
      title: 'Earn an Intern certificate',
      body: 'A free exam with a public verify page.',
      to: '/intern/dashboard',
    },
  ],
};

export const productIllustration = {
  legal: 'justice',
  black: 'ledger',
  green: 'planting',
  intern: 'classroom',
  ai: 'assistant',
  vault: 'vault',
  one: 'partners',
  capital: 'loan',
  'bharat-id': 'idcheck',
  giftox: 'delivery',
};

// Each product's card on the Pirento home: its own small scene, drawn for that card only.
export const productCardArt = {
  legal: 'lawbook',
  black: 'invoice',
  green: 'earth',
  intern: 'gradcap',
  ai: 'chip',
  vault: 'keyring',
  one: 'megaphone',
  capital: 'coins',
  'bharat-id': 'qrcard',
  giftox: 'balloons',
};

// The home's family stacks: one picture per card, by the card's name (ventures, alongside).
export const familyArt = {
  'A T Elevator': 'liftdoors',
  'A T Facility': 'mop',
  'Inzario Space': 'sofa',
  'Shri Sarraf': 'ring',
  'JBC Seva Trust': 'carehands',
};

// Each product home's second picture: how its work goes, under "How it works" (Pirento One has no such section, so its
// picture sits under "Who it is for"). Every scene on the site is used in one place only; captions say only what each
// product does today.
export const productArt = {
  legal: {how: {scene: 'signing', caption: 'Papers drafted, signed and filed, with every step in your dashboard.'}},
  black: {how: {scene: 'gstportal', caption: 'Returns filed on the portal, with the acknowledgement kept for you.'}},
  green: {how: {scene: 'carbonmarket', caption: 'The credit price on a chart; buy and sell from your wallet.'}},
  intern: {how: {scene: 'taskboard', caption: 'Tasks move from to-do to approved, then to a graded certificate.'}},
  ai: {how: {scene: 'summary', caption: 'Share a long document; get the short version in plain words.'}},
  vault: {how: {scene: 'cloudfiles', caption: 'Folders kept encrypted, opened only by you.'}},
  one: {who: {scene: 'commission', caption: 'Each sale your clients make adds your share to your wallet.'}},
  capital: {how: {scene: 'waitlist', caption: 'Every udhar you approve joins one bill on the 1st.'}},
  'bharat-id': {how: {scene: 'consent', caption: 'A business sees your details only after you agree.'}},
  giftox: {how: {scene: 'unboxing', caption: 'A packed box with a card, delivered to the address you give.'}},
};

// Giftox: one box to many people, a box of your own, saved gift dates and the company page in the dashboard; the
// gift's own order page; the recipient's address page; and admin → Giftox. Rules in @pirento/shared data/giftox.js.
export const giftoxCopy = {
  soldOut: 'Sold out',
  partner: 'Sending a box each to many people? Paste their list (CSV)',
  left: (n) => `${n} left`,
  bulk: {
    label: 'Send to many',
    title: 'One box each, / to many people.',
    intro:
      'Choose a box and add the people. Leave someone’s address empty and, once you pay, we text them a link to fill it in themselves.',
    box: 'Box',
    upload: 'Upload a CSV',
    help: 'Columns: name, mobile, email, address, PIN code, state. A header row is fine. Leave address, PIN code and state empty for people who fill in their own.',
    sample: 'Download a sample',
    sampleCsv:
      'name,mobile,email,address,pincode,state\nAsha Verma,9876543210,asha@example.com,"12 MG Road, Hazratganj, Lucknow",226001,Uttar Pradesh\nRavi Kumar,9123456780,,,,\n',
    paste: 'Or paste the list here',
    read: 'Read the list',
    people: (n) => `${n} ${n === 1 ? 'person' : 'people'}`,
    fills: 'Fills in their own',
    remove: 'Remove',
    problems: 'Fix these rows and read the list again',
    line: (n) => (n ? `Line ${n}` : 'The list'),
    forAll: 'For all of them',
    tiers: 'Bulk prices',
    tierRow: (min, pct) => `${min}+ boxes: ${pct}% off`,
    subtotal: 'Boxes',
    off: (pct) => `Bulk price, ${pct}% off`,
    total: 'Total',
    place: 'Place the order',
    placing: 'Placing order',
    min: 'Add at least two people',
  },
  build: {
    label: 'Build a box',
    title: 'A box of / your own.',
    intro: (min, max) => `Choose ${min} to ${max} items. We pack them together and send them to one address.`,
    empty: 'Our team has not listed items for this yet. Pick one of our boxes for now.',
    add: 'Add',
    fee: 'Packing',
    total: 'One box',
    boxes: 'How many boxes? (same contents, same address)',
    place: 'Place the order',
  },
  dates: {
    label: 'Gift dates',
    title: 'Never miss / a gift date.',
    intro: (days) => `Save festivals, birthdays and work anniversaries. We remind you ${days} days before each.`,
    name: 'What is it?',
    kind: 'Kind',
    date: 'Date',
    yearly: 'Every year',
    save: 'Save the date',
    empty: 'No dates saved yet.',
    next: (d) => `Next: ${d}`,
    remove: 'Remove',
  },
  business: {
    label: 'For companies',
    title: 'Gifting for / your company.',
    intro:
      'Send to your whole team in one order, put your logo on the corporate boxes, and keep the year’s orders for your accounts.',
    steps: [
      ['Add your GSTIN', 'Account → Billing details. Your invoices then carry it.', '/account'],
      ['Send to many', 'Upload the list; people without an address fill in their own.', '/giftox/dashboard/bulk'],
      [
        'Your logo on the box',
        'Choose “Put your logo on it?” on the Corporate Signature Box or Welcome Kit.',
        '/giftox#services',
      ],
    ],
    statement: 'The year’s orders',
    statementNote: 'Every paid gift order of the financial year, with its invoice number, as a spreadsheet (CSV).',
    download: 'Download CSV',
    quote: 'Ask for a quote',
    quoteNote: 'For a large order or something we do not list. Our team answers on a support ticket.',
    count: 'How many boxes?',
    which: 'Which box (optional)',
    company: 'Company (optional)',
    note: 'Anything else (optional)',
    send: 'Ask for a quote',
    sent: (n) => `Sent. Ticket #${n}: our team answers there.`,
  },
  order: {
    recipients: 'The people',
    recipientsTitle: 'Who it goes to.',
    status: {
      address: 'Waiting for their address',
      ready: 'Address in',
      shipping: 'Parcel made',
      cancelled: 'Taken off',
    },
    linkSent: 'Link sent',
    resend: 'Send the link again',
    fill: 'Fill in their address',
    save: 'Save address',
    address: 'Address',
    pincode: 'PIN code',
    state: 'State',
    waitingNote: 'Their links go once you pay. Each link works for 14 days; you can fill in any address yourself.',
    branding: 'Your logo',
    brandingSteps: {
      logo: 'Add your logo to this order’s documents (a PNG, SVG or PDF). Our team then makes the mockup.',
      mockup: 'Our team is making the mockup. It will appear in this order’s documents.',
      review:
        'The mockup is in this order’s documents. Approve it, or say what to change. Packing starts once you approve.',
      approved: 'Approved. Your boxes are being packed.',
    },
    approve: 'Approve the mockup',
    change: 'What should change?',
    askChange: 'Ask for changes',
    when: (d) => `Delivery asked for ${d}. We aim for it; the courier decides the day.`,
    trees: 'Trees with this gift',
    treesNote: 'Plant trees with Pirento Green in their name. The certificate number is printed on the gift card.',
    tree: (n, cert) => `${n} tree${n === 1 ? '' : 's'} · certificate ${cert}`,
    plant: 'Plant trees with this gift',
    problem: 'Something wrong?',
    problemNote: 'Add photos to this order’s documents first, then tell us what happened.',
    what: 'What happened?',
    tellUs: 'Tell us more',
    report: 'Report it',
    reported: (n) => `Reported as ticket #${n}. Our team will answer there.`,
    parcels: (sent, all) => `${sent} of ${all} parcels on their way or delivered`,
  },
  address: {
    title: 'A gift / for you.',
    hello: (name, from) => `Hello ${name}, ${from} is sending you a gift.`,
    box: (box) => `It is a ${box}.`,
    when: (d) => `They asked for it to reach you on ${d}.`,
    ask: 'Where should we deliver it?',
    address: 'Address',
    addressHint: 'House, street, area, city',
    pincode: 'PIN code',
    state: 'State',
    send: 'Send my address',
    done: 'Thank you. Your gift is on its way to be packed; the courier will call the mobile this link came to.',
    gone: 'This link has expired or was used. Ask the person who sent the gift for a new one.',
    privacy: 'We use your address only to deliver this gift. The sender does not see it.',
  },
  admin: {
    tabs: {stock: 'Stock', items: 'Items', vendors: 'Vendors', work: 'Waiting', settings: 'Prices'},
    stockIntro:
      'Set how many are on the shelf. Leave it empty to not count a box (it never sells out). The team is told at the warning level.',
    notCounted: 'Not counted',
    stock: 'On the shelf',
    lowAt: 'Warn at',
    vendor: 'Vendor',
    sold30: 'Sold, 30 days',
    save: 'Save',
    reorder: 'Reorder now',
    reorderEmpty: 'Nothing at its warning level.',
    itemsIntro:
      'Items customers can put in a box of their own. Switched off, never deleted. Prices: finance and superadmins.',
    name: 'Name',
    about: 'About (optional)',
    price: 'Price (₹)',
    active: 'On offer',
    addItem: 'Add an item',
    vendorsIntro: 'Who supplies each box and item, and how long they take.',
    contact: 'Contact person',
    phone: 'Phone',
    email: 'Email',
    leadDays: 'Days to deliver to us',
    notes: 'Notes',
    addVendor: 'Add a vendor',
    branding: 'Branded boxes',
    brandingEmpty: 'No branded box waiting.',
    waiting: 'Waiting for addresses',
    waitingEmpty: 'Nobody is waiting to give an address.',
    ratings: 'Latest ratings',
    tiers: 'Bulk discounts',
    tiersIntro: 'Up to 5 tiers: from this many boxes on one order, this much off. None until you set them.',
    from: 'From boxes',
    pct: '% off',
    addTier: 'Add a tier',
    fee: 'Packing fee for a box of your own (₹)',
    saveSettings: 'Save prices',
    sendMockup: 'Send the mockup for approval',
    mockupNote: 'Add the mockup to this order’s documents first.',
    takeOff: 'Take off',
  },
};

/** Words for the product homes' own sections (features/<product>/home/); every number on them comes from shared data. */
export const productHome = {
  // Each home's section headings in its own words (Legal keeps legalHome.titles), so no two sites read alike.
  titles: {
    black: {
      features: 'Your practice, / one workspace.',
      who: 'Built for those / who sign and file.',
      how: 'From approval / to first client.',
      faq: 'What professionals / ask first.',
      related: 'Alongside / your practice.',
    },
    green: {
      features: 'Trees and credits, / side by side.',
      who: 'For anyone / who plants.',
      how: 'From wallet / to forest.',
      faq: 'Before you / trade or plant.',
      related: 'Plant, then / keep going.',
    },
    intern: {
      features: 'Learn, prove, / then work.',
      who: 'Wherever you / are starting from.',
      how: 'From track / to certificate.',
      faq: 'Asked by / every intern.',
      related: 'Once you / are working.',
    },
    ai: {
      features: 'What it does / for you.',
      who: 'For when you / are not sure.',
      how: 'Ask, then / act.',
      faq: 'Before you / ask it.',
      related: 'Where it / helps most.',
    },
    vault: {
      features: 'Locked away, / still yours.',
      who: 'For the people / who count on you.',
      how: 'Set it up / once.',
      faq: 'What people ask / about trust.',
      related: 'Keep going / with your ID.',
    },
    one: {
      features: 'Sell all of / Pirento.',
      who: 'For people / others trust.',
      faq: 'About the / money.',
      related: 'What you / will be selling.',
    },
    capital: {
      features: 'Udhar, / written down.',
      who: 'Both sides / of the counter.',
      how: 'One entry / at a time.',
      faq: 'Before you / take udhar.',
      related: 'Built on / your Bharat ID.',
    },
    'bharat-id': {
      features: 'One ID, / every check.',
      who: 'For everyone / you deal with.',
      how: 'From form / to card.',
      faq: 'Questions / about trust.',
      related: 'What it / opens for you.',
    },
    giftox: {
      features: 'Gifts, / done right.',
      who: 'For every / occasion.',
      how: 'From box / to door.',
      faq: 'Before you / send.',
      related: 'Make it / a bigger gift.',
    },
  },
  blackDue: {
    label: 'Coming up',
    title: 'Your clients’ dates, / at a glance.',
    intro:
      'GST, TDS and income tax dates in the next 90 days. Black also lists each client’s own returns on their card.',
    qrmp: 'Quarterly (QRMP) filers file GSTR-1 by the 13th and GSTR-3B by the 22nd or 24th after the quarter.',
    checked: (d) => `Dates last checked on ${d}.`,
  },
  capitalApproval: {
    label: 'Approving udhar',
    title: 'How much, / how you approve.',
    intro:
      'Slide to an amount to see how it is approved and signed. These are the team’s default amounts; they may change them.',
    amount: 'Amount',
    approve: 'You approve the entry with',
    pin: 'Your Bharat ID PIN and birth date',
    otp: 'An Aadhaar OTP on Digio',
    bill: 'A bill or P2P udhar of this size is signed with',
    billPin: 'Your Bharat ID PIN',
    billEsign: 'Aadhaar eSign on an e-stamp',
    fee: 'Fee when it is settled',
    feeNote: 'Paid by the side that receives the money.',
    basic: (v) => `A Basic Bharat ID stops at ${v} in all; the video KYC lifts it.`,
    device: 'The first approval from a new browser always asks for the Aadhaar OTP.',
  },
  internTracks: {
    label: 'Tracks',
    title: 'Pick a track, / take its exam.',
    intro: 'Read its lessons, then take the exam for a certificate anyone can check.',
    minutes: 'Minutes',
    questions: 'Questions',
    pass: 'To pass',
    retry: 'Try again after',
    hours: (h) => `${h} hours`,
    start: 'Start this track',
  },
  oneMaths: {
    label: 'Work it out',
    title: 'What one sale / could earn.',
    intro: 'Your plan’s rate for that line, on what your client pays. Before any TDS; no income is guaranteed.',
    plan: 'Plan',
    line: 'What they buy',
    amount: 'They pay (₹)',
    earn: 'You would earn',
    rate: (p) => `${p}% on this line`,
    noPlans: 'Plans show here once our team has made them.',
  },
  greenMore: {
    label: 'More ways to plant',
    title: 'Beyond / one tree.',
    items: [
      {title: 'Every month', body: 'A few trees each month, paid from your wallet; stop when you like.'},
      {
        title: 'Planting days',
        body: 'Book a seat and plant with our team on the ground; we remind you the day before.',
      },
      {title: 'Teams', body: 'Plant together with a join code. The team page shows totals only, never who paid.'},
      {
        title: 'For someone else',
        body: 'Name who the trees are for; they get their own page by text, without the price.',
      },
      {title: 'Checked at 6 and 12 months', body: 'Our team writes survival checks with a photo, shown on each drive.'},
      {title: 'A certificate anyone can check', body: 'Every planted order has a PG or PF number to check on Verify.'},
    ],
    map: 'See the map',
    verify: 'Check a certificate',
  },
  aiTools: {
    label: 'Tools',
    title: 'Ready-made, / in each product.',
    intro: 'A few fields in, one job done, inside the product it belongs to.',
    ecosystem: 'Pirento',
  },
  vaultFree: {
    label: 'Free to start',
    title: 'What you get / for nothing.',
    items: [
      {key: 'nominees', label: 'nominees who receive what you leave them'},
      {key: 'trusted', label: 'trusted contact who can say you are well'},
      {key: 'family', label: 'family members who read what you share'},
    ],
    files: (l) => `${l.totalMb} MB for files, up to ${l.fileMb} MB each`,
    plans: 'A Vault plan, bought from your wallet, raises the room, the nominees and the family members.',
  },
  idSafety: {
    label: 'Safety',
    more: [
      {
        title: 'Sharing that ends',
        body: 'Allow a business for 30, 90 or 365 days; we remind you 7 days before it ends.',
      },
      {title: 'A card that checks itself', body: 'The QR on your card is signed, so it can be checked even offline.'},
      {title: 'This was not me', body: 'Every check shows in your bell; one tap opens a ticket if it was not you.'},
    ],
  },
  giftoxCompanies: {
    label: 'For companies',
    title: 'Your logo, / your whole team.',
    intro: 'Branded boxes go out only once you approve the mockup.',
    points: (g) => [
      `Up to ${g.maxRecipients} people from one sheet, each parcel tracked on its own`,
      'A quote for a large order, asked from your dashboard',
      'The financial year’s gifts as one CSV for your accounts',
      'Trees planted with a gift, with a Pirento Foundation certificate',
    ],
  },
  vault: {
    keep: {
      label: 'What you can keep',
      title: 'Every record, / in one place.',
      intro: 'Each kind asks its own few details; the secret ones are sealed before they are saved.',
    },
    quiet: {
      label: 'If you go quiet',
      title: 'Nothing moves / without a person.',
      intro: 'Your nominee gets nothing until our team has called them and checked the death certificate.',
      steps: [
        {
          months: (l) => `Months 1–${l.quietMonths}`,
          title: 'Quiet',
          body: 'Signing in to Pirento counts as a sign of life and starts the clock again.',
        },
        {
          months: (l) => `Months ${l.reminderMonths.join(', ')}`,
          title: 'Reminders',
          body: 'An email and a text each month with an “I am here” link; your trusted contacts get one too.',
        },
        {
          months: (l) => `After month ${l.callAfterMonths}`,
          title: 'A call',
          body: 'Our team calls your nominee and emergency contact, and checks the death certificate.',
        },
        {
          months: () => 'Then',
          title: 'Release',
          body: 'Each nominee gets their own link and code, and sees only what you left them.',
        },
      ],
    },
  },
  capital: {
    label: 'Risk stages',
    title: 'Five stages, / one score.',
    intro:
      'Your Pirento credit score runs from 300 to 900. Its stage sets where your udhar limit starts; paying on time raises it.',
    score: 'Score from',
    limit: 'Starting limit',
    none: 'No udhar',
    note: 'Starting limits as the team has them by default; they may change them. An unpaid default is always stage 5.',
  },
  one: {
    label: 'What you earn on',
    title: 'Every product, / one link.',
    intro: 'A share of what your clients pay, at your plan’s rate for each line.',
    lock: (days) => `A client stays yours for ${days} days from the first link they open.`,
    none: 'Pirento Capital pays no commission, under RBI’s digital lending rules.',
  },
  black: {
    label: 'Documents you can make',
    title: 'Drafted with you, / in the usual form.',
    intro:
      'Pick one, answer its questions step by step, and Pirento AI writes the body. E-stamp and Aadhaar eSign through Digio.',
    count: (n) => `${n} ${n === 1 ? 'document' : 'documents'}`,
    open: 'Open the studio',
  },
  giftox: {
    label: 'Ways to send',
    title: 'One gift / or five hundred.',
    ways: [
      {title: 'One gift', body: (g) => `To one address, with a card of up to ${g.messageChars} characters.`},
      {
        title: 'Many at once',
        body: (g) => `Up to ${g.maxRecipients} people from one sheet; those without an address get their own link.`,
      },
      {
        title: 'Build a box',
        body: (g) => `Put ${g.customMin} to ${g.customMax} of our items together in a box of your own.`,
      },
      {
        title: 'On the day',
        body: (g) =>
          `Pick a day ${g.leadDays} to ${g.maxAheadDays} days ahead, and save dates to be reminded ${g.remindBefore} days before.`,
      },
    ],
  },
};
